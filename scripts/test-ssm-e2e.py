#!/usr/bin/env python3
"""E2E test: SSM workflow - publish blocked -> upload -> approve -> publish -> live.
Plus reject/resubmit flow and permission denials."""
import json, base64, urllib.request

BASE = "http://localhost:3001/api"
results = []

def api(method, path, token=None, body=None, raw=False):
    req = urllib.request.Request(BASE + path, method=method)
    req.add_header("Content-Type", "application/json")
    if token: req.add_header("Authorization", "Bearer " + token)
    data = json.dumps(body).encode() if body is not None else None
    try:
        with urllib.request.urlopen(req, data) as r:
            payload = json.loads(r.read().decode())
            return r.status, payload
    except urllib.error.HTTPError as e:
        try: return e.code, json.loads(e.read().decode())
        except Exception: return e.code, {}

def check(name, cond, detail=""):
    results.append((name, "PASS" if cond else "FAIL", detail))
    print(("PASS" if cond else "FAIL"), "-", name, ("| " + str(detail) if detail else ""))

def login(email):
    st, r = api("POST", "/auth/login", None, {"email": email, "password": "demo123"})
    return r.get("token")

# a tiny valid PDF (minimal one-page PDF)
PDF = b"""%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj
xref
0 4
trailer<</Size 4/Root 1 0 R>>
%%EOF"""
pdf_b64 = base64.b64encode(PDF).decode()
data_url = "data:application/pdf;base64," + pdf_b64

owner = login("katerina@demo.johor")
gov = login("gov@demo.johor")
admin = login("admin@demo.johor")
visitor = login("aisyah@demo.johor")
assert owner and gov and admin and visitor

# 1. create listing
st, r = api("POST", "/owner/listings", owner, {"name": "SSM Test Bistro", "description": "Test bistro for SSM workflow", "district": "Kluang", "priceMin": 10, "priceMax": 30})
OP = r["operator"]["id"]
check("1. create listing", st == 201, OP)

# 2. attempt publish without SSM -> blocked with required message
st, r = api("POST", "/owner/publish", owner, {"operatorId": OP})
check("2. publish blocked without SSM", st == 403 and "cannot be published yet" in r.get("error", ""), r.get("error", "")[:80])

# 3. upload SSM
st, r = api("POST", "/owner/ssm", owner, {
    "operatorId": OP, "legalName": "SSM Test Bistro Sdn Bhd", "entityType": "Company Profile (ROC)",
    "registrationNumber": "123456-A", "registrationDate": "2020-01-15",
    "registeredAddress": "1 Test Road, Kluang", "operatingAddress": "1 Test Road, Kluang",
    "document": data_url, "documentName": "ssm-cert.pdf"})
check("3. SSM upload accepted", st == 201, f"status {st}")

# 3b. bad file content rejected
st, r = api("POST", "/owner/ssm", owner, {"operatorId": OP, "legalName": "x", "entityType": "Company Profile (ROC)",
    "registrationNumber": "1", "document": "data:application/pdf;base64," + base64.b64encode(b"not a pdf at all").decode(), "documentName": "fake.pdf"})
check("3b. fake PDF rejected by content validation", st == 400, r.get("error", "")[:60])

# 4. status pending_review
st, r = api("GET", "/owner/listings", owner)
op = [o for o in r["listings"] if o["id"] == OP][0]
check("4. status pending_review", op.get("ssmVerificationStatus") == "pending_review" and op.get("publicationStatus") == "pending_ssm", op.get("ssmVerificationStatus"))

# 5. not in public feed
st, r = api("GET", "/operators")
check("5. not publicly visible pre-approval", all(o["id"] != OP for o in r["operators"]))

# 6. owner CANNOT review (direct API)
st, r = api("POST", "/ssm/review/approve", owner, {"operatorId": OP, "note": ""})
check("6. owner approve via API rejected (403)", st == 403, st)

# 6b. visitor cannot review
st, r = api("POST", "/ssm/review/approve", visitor, {"operatorId": OP, "note": ""})
check("6b. visitor approve via API rejected (403)", st == 403, st)

# 6c. owner cannot read another's document — create second owner
st, r = api("POST", "/owner/listings", login("railcoffee@demo.johor"), {"name": "Other Owner Probe", "description": "x", "district": "Kluang"})
st2, r2 = api("GET", f"/owner/ssm/document?operatorId={OP}", login("railcoffee@demo.johor"))
check("6c. other owner cannot read SSM document (403)", st2 == 403, st2)

# 6d. visitor cannot read document
st2, r2 = api("GET", f"/owner/ssm/document?operatorId={OP}", visitor)
check("6d. visitor cannot read SSM document (403)", st2 == 403, st2)

# 7. gov starts review
st, r = api("POST", "/ssm/review/review", gov, {"operatorId": OP})
check("7. gov starts review", st == 200 and r["operator"]["ssmVerificationStatus"] == "under_review")

# 8. gov opens document (should contain base64 PDF)
st, r = api("GET", f"/owner/ssm/document?operatorId={OP}", gov)
check("8. gov can view document", st == 200 and r.get("mimeType") == "application/pdf" and len(r.get("dataUrl", "")) > 100)

# 9. gov approves
st, r = api("POST", "/ssm/review/approve", gov, {"operatorId": OP})
check("9. gov approves SSM", st == 200 and r["operator"]["ssmVerificationStatus"] == "approved" and r["operator"]["publicationStatus"] == "pending_publication")

# 10. owner sees APPROVED and publishes
st, r = api("POST", "/owner/publish", owner, {"operatorId": OP})
check("10. owner publishes after approval", st == 200 and r["operator"]["publicationStatus"] == "live" and r["operator"]["status"] == "live")

# 11. business now public with verified badge fields, no SSM doc leaked
st, r = api("GET", "/operators")
pub = [o for o in r["operators"] if o["id"] == OP]
check("11a. business publicly LIVE", len(pub) == 1)
leak = "ssmDocumentData" in json.dumps(r)
check("11b. no SSM document data in public feed", not leak)

# 11c. document access logged in audit
st, r = api("GET", "/admin/audit", admin)
ssm_access = [l for l in r["logs"] if l["action"] == "ssm_document_access"]
check("11c. document access logged", len(ssm_access) >= 1)

# 12. reject/resubmit flow on a second business
st, r = api("POST", "/owner/listings", owner, {"name": "SSM Flow Two", "description": "d", "district": "Muar"})
OP2 = r["operator"]["id"]
api("POST", "/owner/ssm", owner, {"operatorId": OP2, "legalName": "Flow Two", "entityType": "Business Registration Certificate (ROB)",
    "registrationNumber": "777-X", "document": data_url, "documentName": "two.pdf"})
api("POST", "/ssm/review/reject", gov, {"operatorId": OP2, "note": "Illegible scan"})
st, r = api("GET", "/owner/listings", owner)
op2 = [o for o in r["listings"] if o["id"] == OP2][0]
check("12a. rejected with reason", op2["ssmVerificationStatus"] == "rejected" and "Illegible" in (op2.get("ssmRejectionReason") or ""))
# resubmit (replacement upload)
st, r = api("POST", "/owner/ssm", owner, {"operatorId": OP2, "legalName": "Flow Two", "entityType": "Business Registration Certificate (ROB)",
    "registrationNumber": "777-X", "document": data_url, "documentName": "two-fixed.pdf"})
check("12b. resubmission accepted", st == 201)
st, r = api("GET", "/owner/listings", owner)
op2 = [o for o in r["listings"] if o["id"] == OP2][0]
check("12c. resubmitted -> pending_review", op2["ssmVerificationStatus"] == "pending_review")
# approve replacement, verify previous rejection remains in history
api("POST", "/ssm/review/review", gov, {"operatorId": OP2})
st, r = api("POST", "/ssm/review/approve", gov, {"operatorId": OP2})
st, r = api("GET", "/admin/audit", admin)
rejects = [l for l in r["logs"] if l["action"] == "ssm_reject" and OP2 in (l.get("recordId") or "")]
check("12d. previous rejection remains in audit", len(rejects) >= 1)

# 13. admin can also approve (third business)
st, r = api("POST", "/owner/listings", owner, {"name": "SSM Flow Three", "description": "d", "district": "Kluang"})
OP3 = r["operator"]["id"]
api("POST", "/owner/ssm", owner, {"operatorId": OP3, "legalName": "F3", "entityType": "LLP Registration/Notification (SSM)",
    "registrationNumber": "888-Y", "document": data_url, "documentName": "three.pdf"})
st, r = api("POST", "/ssm/review/approve", admin, {"operatorId": OP3})
check("13. admin can approve SSM", st == 200 and r["operator"]["ssmVerificationStatus"] == "approved")

# 14. replacement of an approved doc unpublishes live business
st, r = api("POST", "/owner/ssm", owner, {"operatorId": OP, "legalName": "SSM Test Bistro Sdn Bhd", "entityType": "Company Profile (ROC)",
    "registrationNumber": "123456-A", "document": data_url, "documentName": "replaced.pdf"})
st, r = api("GET", "/owner/listings", owner)
op = [o for o in r["listings"] if o["id"] == OP][0]
check("14. approved-doc replacement resets verification", op["ssmVerificationStatus"] == "pending_review")
st, r = api("GET", "/operators")
check("14b. replaced-doc business removed from public", all(o["id"] != OP for o in r["operators"]))

# 15. owner notifications received
st, r = api("GET", "/notifications", owner)
titles = [n["title"] for n in r["notifications"]]
check("15. owner SSM notifications", any("SSM" in t for t in titles), len([t for t in titles if "SSM" in t]))

print()
fails = [r for r in results if r[1] == "FAIL"]
print(f"TOTAL: {len(results)} checks, {len(fails)} failures")
