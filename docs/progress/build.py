"""기능.tsv → 진행현황.html (옛 사이트와 맞추기 진행 현황). 실행: python3 docs/progress/build.py"""
import html, json, pathlib, datetime, collections
D = pathlib.Path(__file__).parent
rows = []
for i, l in enumerate((D / "기능.tsv").read_text(encoding="utf-8").splitlines(), 1):
    if not l.strip() or l.startswith("#"): continue
    c = (l.split("\t") + [""] * 5)[:5]
    assert c[2] in ("배포", "만듦", "확인중", "남음", "결정", "계약", "안함"), (i, c)
    rows.append(c)
n = collections.Counter(r[2] for r in rows)
total = len(rows) - n["안함"]
made = n["배포"] + n["만듦"] + n["확인중"]
left, wait = n["남음"], n["결정"] + n["계약"]
pct = round(made / total * 100)
today = datetime.date.today()
data = json.dumps(rows, ensure_ascii=False).replace("<", "\\u003c")
page = (D / "틀.html").read_text(encoding="utf-8")
for k, v in dict(DATA=data, TOTAL=total, MADE=made, LIVE=n["배포"], LOCAL=n["만듦"], CHECK=n["확인중"], CHECK_NOTE=f", 그 밖에 확인 중 {n['확인중']}개" if n["확인중"] else "", LEFT=left, WAIT=wait, PCT=pct,
                 W_LIVE=n["배포"] / total * 100, W_LOCAL=(n["만듦"] + n["확인중"]) / total * 100, W_LEFT=left / total * 100, W_WAIT=wait / total * 100,
                 DAY=f"{today.year}년 {today.month}월 {today.day}일").items():
    page = page.replace("{{" + k + "}}", f"{v:.2f}" if isinstance(v, float) else str(v))
assert "{{" not in page
(D / "진행현황.html").write_text(page, encoding="utf-8")
print(f"전체 {total} · 만듦 {made}({pct}%) = 배포 {n['배포']} + 배포 전 {n['만듦']} + 확인 중 {n['확인중']} · 바로 만들 것 {left} · 결정/계약 대기 {wait} · 안 함 {n['안함']}")
