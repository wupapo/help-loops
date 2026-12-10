import math, sys
W,H=720,456
cx,cy,R=360,232,128
people=[('Mina','#22c55e',-90,'🎨','Design'),('Joon','#818cf8',30,'🗄️','Backend'),('Lee','#fbbf24',150,'📣','Marketing')]
def pt(a,r=R): return (cx+r*math.cos(math.radians(a)), cy+r*math.sin(math.radians(a)))
out=[]
o=out.append
o(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="-apple-system,BlinkMacSystemFont,\'SF Pro Display\',\'Segoe UI\',Roboto,\'Apple SD Gothic Neo\',sans-serif">')
o('''<defs>
<radialGradient id="g1" cx="0.12" cy="0.05" r="0.7"><stop offset="0" stop-color="#22c55e" stop-opacity=".22"/><stop offset="1" stop-color="#22c55e" stop-opacity="0"/></radialGradient>
<radialGradient id="g2" cx="0.92" cy="0.1" r="0.6"><stop offset="0" stop-color="#fbbf24" stop-opacity=".22"/><stop offset="1" stop-color="#fbbf24" stop-opacity="0"/></radialGradient>
<radialGradient id="g3" cx="0.6" cy="1" r="0.7"><stop offset="0" stop-color="#818cf8" stop-opacity=".2"/><stop offset="1" stop-color="#818cf8" stop-opacity="0"/></radialGradient>
<marker id="ah" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#10b981"/></marker>
<filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#121418" flood-opacity=".12"/></filter>
<style>
.flow{animation:dash 1.2s linear infinite}
@keyframes dash{to{stroke-dashoffset:-24}}
.av{animation:breathe 4s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.av.b{animation-delay:-2.66s}.av.c{animation-delay:-1.33s}
@keyframes breathe{0%,100%{transform:scale(1)}8%{transform:scale(1.08)}16%{transform:scale(1)}}
</style>
</defs>''')
o(f'<rect width="{W}" height="{H}" rx="28" fill="#f7f6f2"/>')
for g in ('g1','g2','g3'): o(f'<rect width="{W}" height="{H}" rx="28" fill="url(#{g})"/>')
# title
o(f'<text x="40" y="54" font-size="15" font-weight="800" letter-spacing="3" fill="#121418" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">HUMAN API</text>')
o(f'<text x="40" y="80" font-size="14" fill="#5d636c">Pick one thing you give, one thing you need.</text>')
o(f'<text x="{W-40}" y="54" font-size="14" fill="#5d636c" text-anchor="end">A helps B · B helps C · C helps A</text>')
# faint ring
o(f'<circle cx="{cx}" cy="{cy}" r="{R}" fill="none" stroke="#d8d5cc" stroke-width="1.5" stroke-dasharray="2 7"/>')
# arcs between people
gap=24
for i in range(3):
    a0=people[i][2]+gap; a1=people[i][2]+120-gap
    x0,y0=pt(a0); x1,y1=pt(a1)
    o(f'<path d="M{x0:.1f} {y0:.1f} A{R} {R} 0 0 1 {x1:.1f} {y1:.1f}" fill="none" stroke="#10b981" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="10 2" class="flow" marker-end="url(#ah)"/>')
# particles
ring=f'M{cx},{cy-R} a{R},{R} 0 1,1 0,{2*R} a{R},{R} 0 1,1 0,{-2*R}'
o(f'<path id="ring" d="{ring}" fill="none"/>')
for k,b in enumerate(['0s','-1.333s','-2.666s']):
    o(f'<circle r="6" fill="#10b981" opacity=".9"><animateMotion dur="4s" repeatCount="indefinite" begin="{b}"><mpath href="#ring"/></animateMotion></circle>')
# pills on arcs (skill being given)
for i in range(3):
    name,col,a,emo,skill=people[i]
    mx,my=pt(a+60,R+2)
    w=34+len(skill)*9.6
    o(f'<g filter="url(#sh)"><rect x="{mx-w/2:.1f}" y="{my-18:.1f}" width="{w:.1f}" height="36" rx="18" fill="#ffffff" stroke="#bbf7d0" stroke-width="1.5"/></g>')
    o(f'<text x="{mx:.1f}" y="{my+5.5:.1f}" font-size="15.5" font-weight="700" text-anchor="middle" fill="#047857">{emo} {skill}</text>')
# avatars
cls=['a','b','c']
for i,(name,col,a,emo,skill) in enumerate(people):
    x,y=pt(a)
    o(f'<g class="av {cls[i]}"><circle cx="{x:.1f}" cy="{y:.1f}" r="34" fill="#ffffff" filter="url(#sh)"/><circle cx="{x:.1f}" cy="{y:.1f}" r="27" fill="{col}" fill-opacity=".9"/>')
    o(f'<text x="{x:.1f}" y="{y+7:.1f}" font-size="20" font-weight="800" text-anchor="middle" fill="#ffffff">{name[0]}</text></g>')
    # label
    lx,ly=pt(a,R+62)
    anchor='middle'
    if a==30: lx,ly=x+44,y+5; anchor='start'
    if a==150: lx,ly=x-44,y+5; anchor='end'
    if a==-90: lx,ly=x+46,y+6; anchor='start'
    need=people[(i+2)%3][4]
    o(f'<text x="{lx:.1f}" y="{ly-8:.1f}" font-size="16" font-weight="800" text-anchor="{anchor}" fill="#121418">{name}</text>')
    o(f'<text x="{lx:.1f}" y="{ly+12:.1f}" font-size="13" text-anchor="{anchor}" fill="#b45309">needs {need}</text>')
# center
o(f'<text x="{cx}" y="{cy-4}" font-size="22" font-weight="800" text-anchor="middle" fill="#121418" letter-spacing="-0.5">Everyone gives.</text>')
o(f'<text x="{cx}" y="{cy+24}" font-size="22" font-weight="800" text-anchor="middle" fill="#10b981" letter-spacing="-0.5">Everyone gets.</text>')
# footer steps
steps=[('1','Scan & pick'),('2','Loop lights up'),('3','All tap “I’m in”'),('4','Contacts unlock')]
ws=[len(t)*7.1+48 for _,t in steps]
total=sum(ws)+10*(len(ws)-1)
sx=(W-total)/2
for (n,t),w in zip(steps,ws):
    o(f'<rect x="{sx:.1f}" y="{H-60}" width="{w:.1f}" height="32" rx="16" fill="#ffffff" stroke="#e7e5de"/>')
    o(f'<circle cx="{sx+17:.1f}" cy="{H-44}" r="10" fill="#121418"/><text x="{sx+17:.1f}" y="{H-40}" font-size="11.5" font-weight="800" text-anchor="middle" fill="#ffffff">{n}</text>')
    o(f'<text x="{sx+34:.1f}" y="{H-39.5}" font-size="13" font-weight="650" fill="#121418">{t.replace("&","&amp;")}</text>')
    sx+=w+10
o('</svg>')
open(sys.argv[1] if len(sys.argv) > 1 else 'public/how-it-works.svg','w').write('\n'.join(out))
