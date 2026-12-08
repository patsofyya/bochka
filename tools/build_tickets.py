#!/usr/bin/env python3
"""
Собирает data/tickets.js из sources/Билеты_МО.md и пишет список дополнений.

  python3 tools/build_tickets.py

Нужен pandoc. Формат файла описан в его начале («Как устроен файл»).
Пометки: ⟨доп.⟩ → плашка «дополнено — сверь», ⟨уточнить…⟩ → плашка «уточнить».
"""
import html, json, os, re, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'sources', 'Билеты_МО.md')
OUT = os.path.join(ROOT, 'data', 'tickets.js')
LIST = os.path.join(ROOT, 'Список_дополнений.md')

MARK = re.compile(r'\s*⟨([^⟩]+)⟩')


def mark_md(s):
    """Пометки → pandoc-спаны (для блока конспекта)."""
    def rep(m):
        t = m.group(1)
        out = ''
        if 'доп' in t: out += ' [дополнено — сверь]{.dop}'
        if 'уточн' in t: out += ' [уточнить]{.utc}'
        return out or f' ({t})'
    return MARK.sub(rep, s)


def inline(s):
    """Короткий markdown (жирный, курсив) → HTML, с плашками."""
    s = html.escape(s, quote=False)
    s = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', s)
    s = re.sub(r'(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])', r'<i>\1</i>', s)
    def rep(m):
        t = m.group(1); out = ''
        if 'доп' in t: out += ' <span class="dop">дополнено — сверь</span>'
        if 'уточн' in t: out += ' <span class="utc">уточнить</span>'
        return out or f' ({t})'
    return MARK.sub(rep, s).strip()


def plain(s):
    s = MARK.sub('', s)
    s = re.sub(r'\*\*(.+?)\*\*', r'\1', s)
    return re.sub(r'(?<![\w*])\*(.+?)\*', r'\1', s).strip()


def pandoc(md):
    return subprocess.run(['pandoc', '-f', 'commonmark_x-smart', '-t', 'html', '--wrap=none'], input=md, capture_output=True, text=True, check=True).stdout


def section(body, name):
    m = re.search(r'^### ' + re.escape(name) + r'\s*\n(.*?)(?=^### |\Z)', body, re.S | re.M)
    return m.group(1).strip() if m else ''


def card_of(line):
    """Строка «Имена, даты, названия» → флеш-карточка (лицо / оборот)."""
    p = plain(line)
    for sep in (' — ', ': '):
        if sep in p:
            a, b = p.split(sep, 1)
            if 2 <= len(a) <= 120 and len(b) >= 2: return {'f': a.strip(), 'b': b.strip()}
    m = re.search(r'\b(1[0-9]{3}|20[0-9]{2})\b', p)
    if m: return {'f': p[:m.start()] + '____' + p[m.end():], 'b': p, 'cloze': True}
    return None


def main():
    text = open(SRC, encoding='utf-8').read()
    parts = re.split(r'^## Билет (\d+)\. (.+)$', text, flags=re.M)
    tickets, added = [], []
    for i in range(1, len(parts), 3):
        n, title, body = int(parts[i]), parts[i + 1].strip(), parts[i + 2]
        body = re.sub(r'\n---\s*$', '', body.strip())
        related = [int(x) for x in re.findall(r'\d+', section(body, 'Связанные билеты'))]
        note = None
        for k, kind in (('Внимание', 'warn'), ('Пример по выбору', 'choice'), ('Как отвечать', 'how')):
            s = section(body, k)
            if s: note = {'kind': kind, 'title': k, 'html': inline(' '.join(s.split('\n')))}
        plan = [inline(re.sub(r'^\d+\.\s*', '', l)) for l in section(body, 'План ответа').split('\n') if l.strip()]
        answer = pandoc(mark_md(section(body, 'Конспект')))
        answer = answer.replace('<table>', '<div class="tbl"><table>').replace('</table>', '</table></div>')
        facts = []
        for l in re.findall(r'^- (.+)$', section(body, 'Имена, даты, названия'), re.M):
            f = {'html': inline(l), 'added': 'доп' in l}
            c = card_of(l)
            if c: f['card'] = c
            facts.append(f)
        pockets = []
        pk = section(body, 'Кармашки')
        for q, a in re.findall(r'\*\*В:\*\*\s*(.+?)\n\*\*О:\*\*\s*(.+?)(?=\n\*\*В:\*\*|\Z)', pk, re.S):
            pockets.append({'q': inline(q.strip()), 'a': inline(a.strip()), 'added': 'доп' in a or 'доп' in q})
        tickets.append({'n': n, 'title': title.rstrip('.') + '.', 'related': related, 'note': note, 'plan': plan,
                        'answer': answer, 'facts': facts, 'pockets': pockets})
        # список дополнений
        lines = [l for l in body.split('\n') if '⟨' in l and not l.startswith('###')]
        if lines: added.append((n, title, lines))
    assert [t['n'] for t in tickets] == list(range(1, 35)), [t['n'] for t in tickets]
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write('// Сгенерировано tools/build_tickets.py из sources/Билеты_МО.md. Руками не править.\n')
        f.write('window.TICKETS = ' + json.dumps(tickets, ensure_ascii=False, separators=(',', ':')) + ';\n')
    with open(LIST, 'w', encoding='utf-8') as f:
        f.write('# Что дописано не из твоих материалов: сверить\n\n')
        f.write('⟨доп.⟩: нет в конспекте и старых билетах, дописано по Уставу ООН, уставам и сайтам организаций, общим источникам.\n')
        f.write('⟨уточнить⟩: факт мог измениться к декабрю 2026 (руководители, составы, председательства).\n\n')
        for n, title, lines in added:
            f.write(f'## Билет {n}. {title}\n\n')
            for l in lines:
                l = l.strip()
                l = re.sub(r'^[-*]\s+|^\d+\.\s+', '', l)
                l = l.replace('**В:**', 'Кармашек: ').replace('**О:**', 'Ответ: ')
                f.write(f'- {plain(l.replace("⟨", "[").replace("⟩", "]")) if False else l}\n')
            f.write('\n')
    n_dop = sum(len(re.findall('⟨[^⟩]*доп', '\n'.join(x[2]))) for x in added)
    n_utc = sum(len(re.findall('⟨[^⟩]*уточн', '\n'.join(x[2]))) for x in added)
    print(f'билетов {len(tickets)}; планов {sum(len(t["plan"]) for t in tickets)} пунктов; фактов {sum(len(t["facts"]) for t in tickets)} '
          f'(карточек {sum(1 for t in tickets for x in t["facts"] if "card" in x)}); кармашков {sum(len(t["pockets"]) for t in tickets)}; '
          f'пометок доп {n_dop}, уточнить {n_utc}; размер {os.path.getsize(OUT) // 1024} КБ')


if __name__ == '__main__':
    main()
