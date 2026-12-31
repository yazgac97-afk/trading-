"""Shredder: reads release data from the Bloomberg Desktop API on this computer (localhost:8194). Read only.
One JSON request per line on stdin, one JSON answer per line on stdout."""
import json
import sys
import time
from datetime import date, datetime, time as dtime

TIMEOUT = 12
_session = None


class Fail(Exception):
    def __init__(self, code, text=""):
        super().__init__(text or code)
        self.code = code


def drop():
    global _session
    s, _session = _session, None
    if s is not None:
        try:
            s.stop()
        except Exception:
            pass


def session():
    global _session
    if _session is None:
        import blpapi
        o = blpapi.SessionOptions()
        o.setServerHost("localhost")
        o.setServerPort(8194)
        s = blpapi.Session(o)
        if not s.start():
            raise Fail("noterm")
        _session = s
    return _session


def ask(service, operation, params):
    import blpapi
    try:
        s = session()
        if not s.openService(service):
            raise Fail("noterm", service)
        req = s.getService(service).createRequest(operation)
        req.fromPy(params)
        cid = s.sendRequest(req)
        out, end = [], time.monotonic() + TIMEOUT
        while True:
            left = int((end - time.monotonic()) * 1000)
            if left <= 0:
                raise Fail("slow")
            ev = s.nextEvent(left)
            kind = ev.eventType()
            for msg in ev:
                if kind == blpapi.Event.SESSION_STATUS and str(msg.messageType()) == "SessionTerminated":
                    raise Fail("noterm")
                if cid not in msg.correlationIds():
                    continue
                if kind == blpapi.Event.REQUEST_STATUS:
                    raise Fail("request", str(msg.toPy()))
                if kind in (blpapi.Event.RESPONSE, blpapi.Event.PARTIAL_RESPONSE):
                    d = msg.toPy()
                    if "responseError" in d:
                        raise Fail("request", d["responseError"].get("message", str(d["responseError"])))
                    out.append(d)
            if kind == blpapi.Event.RESPONSE:
                return out
    except Exception:
        drop()  # never reuse a session that may hold stale events
        raise


def ref(a):
    r = {}
    for m in ask("//blp/refdata", "ReferenceDataRequest", {"securities": a["secs"], "fields": a["fields"]}):
        for sd in m.get("securityData", []):
            e = sd.get("securityError")
            r[sd.get("security")] = {"error": e.get("message", "error")} if e else sd.get("fieldData", {})
    return r


def search(a):
    res = ask("//blp/instruments", "instrumentListRequest", {"query": a["q"], "maxResults": int(a.get("max", 8))})
    return [x for m in res for x in m.get("results") or []]


def test(a):
    if not session().openService("//blp/refdata"):
        drop()
        raise Fail("noterm")
    return True


OPS = {"ref": ref, "search": search, "test": test}


def enc(o):
    return o.isoformat() if isinstance(o, (date, datetime, dtime)) else str(o)


def say(o):
    sys.stdout.buffer.write(json.dumps(o, default=enc).encode("ascii") + b"\n")
    sys.stdout.buffer.flush()


def main():
    try:
        import blpapi
    except Exception as e:
        say({"hello": False, "code": "noblpapi", "why": str(e)[:200], "python": sys.executable})
        return
    say({"hello": True, "blpapi": getattr(blpapi, "__version__", "?"), "python": sys.executable})
    for line in sys.stdin.buffer:
        if not line.strip():
            continue
        try:
            m = json.loads(line)
        except ValueError:
            continue
        try:
            say({"id": m.get("id"), "r": OPS[m["op"]](m.get("a") or {})})
        except Fail as e:
            say({"id": m.get("id"), "code": e.code, "why": str(e)[:300]})
        except Exception as e:
            say({"id": m.get("id"), "code": "error", "why": (type(e).__name__ + ": " + str(e))[:300]})
    drop()


if __name__ == "__main__":
    main()
