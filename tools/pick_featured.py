"""Combine two raters' scores, suggest featured maps and put higher-rated maps first within each year.

Reads review/rater-a.csv and review/rater-b.csv (private, ignored by Git) with the columns
id,question,type,symbols,hierarchy,legend,depth,snapshot[,note], each score 0 to 4.
Writes review/scores.csv and updates the order in data/projects.json. The instructor's featured maps
stay as they are; run with --apply to replace them with the suggestions.
Rules and weights are explained in EVALUATION.md.
"""
import csv, json, sys
from collections import Counter

WEIGHTS = dict(question=20, type=20, symbols=15, hierarchy=15, legend=10, depth=10, snapshot=10)
FEATURED, PASS, PER_YEAR, PER_THEME, PER_TYPE = 9, 65, 2, 2, 3


def totals(path):
    with open(path, encoding='utf8', newline='') as f:
        return {r['id']: sum(int(r[k]) * w / 4 for k, w in WEIGHTS.items()) for r in csv.DictReader(f)}


a, b = totals('review/rater-a.csv'), totals('review/rater-b.csv')
data = json.load(open('data/projects.json', encoding='utf8'))
projects = data['projects']
# maps without scores (most course maps) keep their order after the rated ones
rated = a.keys() & b.keys()
mean = {p['id']: (a[p['id']] + b[p['id']]) / 2 if p['id'] in rated else -1 for p in projects}
year, theme, kind, chosen = Counter(), Counter(), Counter(), set()
pool = [p for p in projects if p['final'] and p['url'] and mean[p['id']] >= PASS]
early = min(p['year'] for p in projects) + 2
while len(chosen) < FEATURED:
    open_ = [p for p in pool if p['id'] not in chosen and year[p['year']] < PER_YEAR
             and theme[p['theme']] < PER_THEME and kind[p['technique'][0]] < PER_TYPE]
    # the first place is reserved for the course's first three years
    open_ = [p for p in open_ if p['year'] <= early] if not chosen else open_
    if not open_:
        break
    best = max(open_, key=lambda p: (mean[p['id']], -(year[p['year']] + theme[p['theme']] + kind[p['technique'][0]])))
    chosen.add(best['id'])
    year[best['year']] += 1; theme[best['theme']] += 1; kind[best['technique'][0]] += 1

print('Suggested:', *sorted(chosen))
if '--apply' in sys.argv:
    for p in projects:
        p.pop('featured', None)
        if p['id'] in chosen:
            p['featured'] = sorted(chosen).index(p['id']) + 1
chosen = {p['id'] for p in projects if p.get('featured')}
print('Featured: ', *sorted(chosen))
projects.sort(key=lambda p: (p['year'], not p['final'], -mean[p['id']]))
rows = lambda r: ',\n'.join(json.dumps(i, ensure_ascii=False) for i in r)
with open('data/projects.json', 'w', encoding='utf8', newline='\n') as f:
    f.write('{' + ',\n'.join(f'"{k}":[\n{rows(v)}\n]' for k, v in data.items()) + '}\n')
with open('review/scores.csv', 'w', encoding='utf8', newline='') as f:
    w = csv.writer(f)
    w.writerow(['id', 'title', 'rater_a', 'rater_b', 'mean', 'recheck', 'featured'])
    for p in sorted((p for p in projects if p['id'] in rated), key=lambda p: -mean[p['id']]):
        i = p['id']
        w.writerow([i, p['title'], a[i], b[i], mean[i], 'yes' if abs(a[i] - b[i]) > 15 else '', 'yes' if i in chosen else ''])
