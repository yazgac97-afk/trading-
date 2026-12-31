# Stand-in for Bloomberg's library, driven by the JSON file in FAKE_BLP. Only what the bridge and Shredder use.
import json, os
__version__ = "fake"
class Event: SESSION_STATUS = 2; REQUEST_STATUS = 4; RESPONSE = 5; PARTIAL_RESPONSE = 6
class SessionOptions:
    def setServerHost(s, h): assert h == "localhost"
    def setServerPort(s, p): assert p == 8194
class Msg:
    def __init__(s, c, d): s.c, s.d = c, d
    def correlationIds(s): return [s.c]
    def messageType(s): return "x"
    def toPy(s): return s.d
class Ev(list):
    def __init__(s, t, m): super().__init__(m); s.t = t
    def eventType(s): return s.t
class Req:
    def __init__(s, o): s.o = o
    def fromPy(s, p): s.p = p
def state(): return json.load(open(os.environ["FAKE_BLP"]))
N = [0]
class Session:
    def __init__(s, o): s.q = []
    def start(s): return bool(state().get("up", True))
    def stop(s): pass
    def openService(s, x): return bool(state().get("up", True))
    def getService(s, x): return s
    def createRequest(s, o): return Req(o)
    def sendRequest(s, r):
        N[0] += 1; c = N[0]; st = state(); p = r.p
        if not st.get("up", True): raise RuntimeError("down")
        s.q.append(Ev(2, [Msg(None, {})]))
        if r.o == "ReferenceDataRequest":
            out = [{"security": x, "fieldExceptions": [], "fieldData": {k: v for k, v in st["secs"][x].items() if k in p["fields"]}} if x in st["secs"] else {"security": x, "securityError": {"message": "Unknown"}, "fieldData": {}} for x in p["securities"]]
            s.q.append(Ev(5, [Msg(c, {"securityData": out})]))
        elif r.o == "instrumentListRequest":
            w = p["query"].lower().split(); s.q.append(Ev(5, [Msg(c, {"results": [{"security": k.replace(" Index", "<index>"), "description": v["NAME"]} for k, v in st["secs"].items() if all(q in v["NAME"].lower() for q in w)]})]))
        return c
    def nextEvent(s, t): return s.q.pop(0)
