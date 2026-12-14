"""Integration tests. Supply a disposable local PostgreSQL database named nexdesk_test."""
import os
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit
import pytest
import psycopg
from fastapi.testclient import TestClient

url = os.getenv("NEXDESK_TEST_URL", "")
parts = urlsplit(url)
if parts.hostname not in ("127.0.0.1", "localhost") or parts.path != "/nexdesk_test":
    pytest.skip("Requires an isolated local nexdesk_test database", allow_module_level=True)

os.environ.update(DATABASE_URL=url, SECRET_KEY=uuid.uuid4().hex, SEED_DEMO="1",
                  CORS_ORIGINS="http://localhost:5173", SMTP_USERNAME="", SMTP_PASSWORD="")
from app.main import app
from app.clock import now

def test_reservations(monkeypatch):
    with TestClient(app) as client, psycopg.connect(url,autocommit=True) as conn:
        email = f"{uuid.uuid4().hex}@example.com"
        password = uuid.uuid4().hex
        data = {"email":email,"password":password}
        signup=client.post("/auth/signup", json=data)
        assert signup.status_code == 201
        assert client.post("/auth/signup",json=data).status_code == 409
        auth = client.post("/auth/login",data={"username":email.upper(),"password":password}).json()
        assert auth["role"] == "employee"
        headers={"Authorization":"Bearer "+auth["access_token"]}
        inventory=client.get("/desks/").json()
        assert inventory["total"] == 66
        desk=inventory["desks"][0]
        key=desk["desk_id"]
        start=now()+timedelta(days=3)
        def reserve(t,code=key):
            return client.post("/bookings/",headers=headers,json={
                "desk_id":code,"start_time":t.isoformat(),"end_time":(t+timedelta(hours=2)).isoformat()})
        assert reserve(now()-timedelta(minutes=15)).status_code == 422
        assert reserve(start,"not-a-desk").status_code == 422
        with ThreadPoolExecutor(2) as pool:
            results=list(pool.map(reserve,[start,start]))
        assert sorted(r.status_code for r in results)==[201,409]
        bid=next(r.json()["id"] for r in results if r.status_code==201)
        assert client.get(f"/desks/{key}/busy?day={start.date()}").json()
        init=f"/checkin/initialize/{bid}"
        assert client.post(init,headers=headers).status_code==409
        assert client.delete(f"/bookings/{bid}",headers=headers).status_code==200
        assert client.get("/bookings/me",headers=headers).json()[0]["status"]=="cancelled"
        bid=reserve(start).json()["id"]
        conn.execute("UPDATE bookings SET start_time=%s,end_time=%s WHERE id=%s",
                     (now()-timedelta(minutes=1),now()+timedelta(hours=1),bid))
        qr=client.post(f"/checkin/initialize/{bid}",headers=headers).json()
        assert 1700 < qr["auto_release_window_seconds"] < 1800
        verify=client.post("/checkin/verify",json={"token_string":qr["qr_token_string"]},headers=headers)
        assert verify.status_code==200
        assert reserve(now()+timedelta(minutes=5)).status_code==409
        other=reserve(start).json()["id"]
        conn.execute("UPDATE bookings SET start_time=%s WHERE id=%s",(now()-timedelta(minutes=31),other))
        assert "no_show" in [b["status"] for b in client.get("/bookings/me",headers=headers).json()]
        assert client.get("/admin/bookings",headers=headers).status_code==403
        conn.execute("UPDATE users SET role='admin' WHERE email=%s",(email,))
        assert client.get("/admin/bookings",headers=headers).status_code==200
        for factor in [1.5,1]:
            assert client.post("/analytics/pricing-override",headers=headers,params={
                "zone_identifier":"Ahmedabad","surge_multiplier":factor}).status_code==200
            assert client.get("/desks/").json()["desks"][0]["base_price"]==99*factor
        from app.services.mailer import mailer_service
        monkeypatch.setenv("FRONTEND_URL","https://example.com")
        monkeypatch.setattr(mailer_service, "smtp_username", "local-test")
        monkeypatch.setattr(mailer_service, "smtp_password", uuid.uuid4().hex)
        outbox=[]
        monkeypatch.setattr(mailer_service, "send_recovery", lambda recipient,link:outbox.append(link))
        assert client.post("/auth/forgot-password", json={"email":email}).status_code==200
        new = {"token":outbox[0].split("#reset=")[1],"password":uuid.uuid4().hex}
        assert client.post("/auth/reset-password",json=new).status_code==200
        assert client.post("/auth/reset-password",json=new).status_code==400
        assert client.post("/auth/login",data={"username":email,"password":new["password"]}).status_code==200
        conn.execute("DELETE FROM users WHERE email=%s",(email,))

def test_provider_setup(monkeypatch):
    from app.core.config import settings
    from app.services.mailer import mailer_service
    from unittest.mock import Mock
    monkeypatch.setenv("FRONTEND_URL", "https://example.com")
    monkeypatch.setenv("BREVO_SENDER", "sender@example.com")
    monkeypatch.setenv("BREVO_API_KEY", uuid.uuid4().hex)
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", "example.apps.googleusercontent.com")
    post = Mock(return_value=Mock(status_code=201))
    monkeypatch.setattr("app.services.mailer.requests.post", post)
    with TestClient(app) as client:
        result = client.get("/auth/providers").json()
        assert result == {"google": True, "google_client_id": settings.GOOGLE_CLIENT_ID, "recovery": True}
    link = "https://example.com/login#reset=example"
    mailer_service.send_recovery("person@example.com", link)
    assert link in post.call_args.kwargs["json"]["textContent"]
    assert post.call_args.kwargs["json"]["to"] == [{"email":"person@example.com"}]
