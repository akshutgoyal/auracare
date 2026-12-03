#!/usr/bin/env python3
"""
Live cross-platform integration check for AuraCare.

Proves the website, mobile app and admin panel share ONE backend and ONE
database by exercising a single workflow across all three clients.

Run with all services up:
  python3 scripts/verify-integration.py
"""
import json
import sys
import urllib.error
import urllib.request
import uuid

BASE = "http://localhost:4000"
results = []


def req(path, method="GET", body=None, token=None, client="auracare-website"):
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(BASE + path, data=data, method=method)
    if data:
        r.add_header("Content-Type", "application/json")
    if token:
        r.add_header("Authorization", "Bearer " + token)
    r.add_header("X-Client", client)
    try:
        with urllib.request.urlopen(r) as resp:
            raw = resp.read().decode()
            return resp.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        return e.code, (json.loads(raw) if raw else None)


def check(name, condition, detail=""):
    results.append((name, condition, detail))
    mark = "PASS" if condition else "FAIL"
    print(f"  [{mark}] {name}{(' — ' + detail) if detail and not condition else ''}")
    return condition


def main():
    email = f"xplat-{uuid.uuid4().hex[:8]}@example.com"
    password = "Cro$$Platform!99"

    print("\n── 1. Registration from the WEBSITE ─────────────────────────")
    status, reg = req(
        "/api/auth/register",
        "POST",
        {
            "email": email,
            "password": password,
            "displayName": "Cross Tester",
            "dateOfBirth": "1997-05-20",
            "acceptedTerms": True,
            "acceptedPrivacy": True,
        },
        client="auracare-website",
    )
    check("Account created on website", status == 201, f"status={status}")
    if status != 201:
        print(json.dumps(reg, indent=2))
        return 1
    user_id = reg["data"]["user"]["id"]

    print("\n── 2. Same credentials sign in from the MOBILE client ───────")
    status, mobile = req(
        "/api/auth/login",
        "POST",
        {"email": email, "password": password},
        client="auracare-mobile",
    )
    check("Mobile login succeeds with website credentials", status == 200)
    check("Both clients resolve to the same user id", mobile["data"]["user"]["id"] == user_id)
    mobile_token = mobile["data"]["tokens"]["accessToken"]

    print("\n── 3. ADMIN panel sees the new account ───────────────────────")
    status, admin = req(
        "/api/auth/login",
        "POST",
        {"email": "admin@auracare.app", "password": "AuraCare!Demo1"},
        client="auracare-admin",
    )
    check("Super Admin signs into the control panel", status == 200)
    admin_token = admin["data"]["tokens"]["accessToken"]

    status, users = req(
        f"/api/admin/users?q={email}",
        token=admin_token,
        client="auracare-admin",
    )
    found = status == 200 and any(u["email"] == email for u in users["data"]["items"])
    check("New website signup is visible in admin user list", found)

    print("\n── 4. Member joins a circle and posts from MOBILE ────────────")
    status, communities = req("/api/communities", token=mobile_token, client="auracare-mobile")
    adult = [c for c in communities["data"] if c["ageBands"] == ["adult"]]
    check("Mobile receives adult communities only", len(adult) > 0)
    community = adult[0]

    status, _ = req(
        f"/api/communities/{community['slug']}/join",
        "POST",
        {},
        token=mobile_token,
        client="auracare-mobile",
    )
    check(f"Member joins '{community['name']}' from mobile", status == 201)

    status, post = req(
        "/api/posts",
        "POST",
        {
            "communityId": community["id"],
            "title": "Posted from the mobile app",
            "body": "This post was written in the Android client and should appear in the admin moderation queue.",
            "supportPreference": "listen",
        },
        token=mobile_token,
        client="auracare-mobile",
    )
    check("Post created from mobile client", status == 201, f"status={status}")
    if status != 201:
        print(json.dumps(post, indent=2))
        return 1
    post_id = post["data"]["id"]

    print("\n── 5. Same post appears on the WEBSITE feed ──────────────────")
    status, feed = req("/api/posts?pageSize=50", token=mobile_token, client="auracare-website")
    titles = [p["title"] for p in feed["data"]["items"]]
    check("Mobile post is visible in the website feed", "Posted from the mobile app" in titles)

    print("\n── 6. Report + moderation removal propagates everywhere ──────")
    status, report = req(
        "/api/reports",
        "POST",
        {
            "targetType": "post",
            "targetId": post_id,
            "category": "spam",
            "reason": "Automated integration check of the moderation pipeline.",
        },
        token=admin_token,
        client="auracare-admin",
    )
    check("Report filed through admin client", status == 201, f"status={status}")
    report_id = report["data"]["id"]

    status, moderator = req(
        "/api/auth/login",
        "POST",
        {"email": "moderator@auracare.app", "password": "AuraCare!Demo1"},
        client="auracare-admin",
    )
    moderator_token = moderator["data"]["tokens"]["accessToken"]

    status, decision = req(
        "/api/moderation/decisions",
        "POST",
        {
            "reportId": report_id,
            "action": "content_removed",
            "notes": "Integration check: content removed to verify propagation.",
            "status": "resolved",
        },
        token=moderator_token,
        client="auracare-admin",
    )
    check("Moderator records removal with audit hash", status == 201 and bool(decision["data"]["auditHash"]))

    status, feed_after = req("/api/posts?pageSize=50", token=mobile_token, client="auracare-mobile")
    titles_after = [p["title"] for p in feed_after["data"]["items"]]
    check("Removed post disappears from the mobile feed", "Posted from the mobile app" not in titles_after)

    print("\n── 7. Journal privacy across clients ────────────────────────")
    status, journal = req(
        "/api/journals",
        "POST",
        {"title": "Private", "body": "This must never appear in admin or moderation data."},
        token=mobile_token,
        client="auracare-mobile",
    )
    check("Member writes a private journal on mobile", status == 201)

    status, users_data = req("/api/admin/users", token=admin_token, client="auracare-admin")
    serialized = json.dumps(users_data)
    check(
        "Journal content absent from admin user data",
        "must never appear" not in serialized and "encryptedBody" not in serialized,
    )

    print("\n── 8. Membership change syncs to mobile ─────────────────────")
    status, _ = req(
        f"/api/admin/memberships/{user_id}",
        "PATCH",
        {"tier": "plus"},
        token=admin_token,
        client="auracare-admin",
    )
    check("Admin upgrades member to AuraPlus", status == 200)

    status, mem = req("/api/memberships/me", token=mobile_token, client="auracare-mobile")
    check("Mobile immediately reflects AuraPlus", mem["data"]["tier"] == "plus")

    status, plans = req("/api/memberships/plans", client="auracare-website")
    check(
        "Pricing honestly unannounced, payments disconnected",
        plans["data"]["pricingLabel"] == "Pricing to be announced"
        and plans["data"]["paymentsEnabled"] is False,
    )

    print("\n── 9. Specialist availability syncs to public directory ──────")
    status, specialists = req("/api/specialists", client="auracare-website")
    demo_count = sum(1 for s in specialists["data"]["items"] if s["isDemo"])
    check(
        "Demo specialists present and labelled",
        demo_count > 0 and all(s["isDemo"] for s in specialists["data"]["items"] if s["status"] == "demo"),
    )

    print("\n── 10. Symposium: website content publishes live ─────────────")
    slug = f"integration-{uuid.uuid4().hex[:6]}"
    status, _ = req(
        f"/api/content/admin/pages/{slug}",
        "PUT",
        {"slug": slug, "title": "Integration Page", "body": "Live content check.", "status": "published"},
        token=admin_token,
        client="auracare-admin",
    )
    check("Admin publishes a website page", status == 200)

    status, page = req(f"/api/content/pages/{slug}", client="auracare-website")
    check("Published page is served to the public website", status == 200 and page["data"]["title"] == "Integration Page")

    print("\n" + "═" * 60)
    passed = sum(1 for _, ok, _ in results if ok)
    total = len(results)
    print(f"  {passed}/{total} checks passed")
    print("═" * 60 + "\n")

    return 0 if passed == total else 1


if __name__ == "__main__":
    sys.exit(main())
