"""ui-estimate-basic.js を template.html に埋め込み、ui-estimate-standalone.html を作る。"""
import re
from pathlib import Path

root = Path(__file__).resolve().parent.parent
js = (root / 'ui-estimate-basic.js').read_text(encoding='utf-8')
html = (root / 'tools' / 'template.html').read_text(encoding='utf-8')

# HTML の中に直接書くため、script を閉じる文字列とコメントの開始を無害にする
js = re.sub(r'</script', r'<\\/script', js, flags=re.I).replace('<!--', '<\\!--')
tag = '<script src="ui-estimate-basic.js"></script>'
assert html.count(tag) == 1, 'template.html に読み込みの行が見つかりません'

(root / 'ui-estimate-standalone.html').write_text(html.replace(tag, '<script>\n' + js + '\n</script>'), encoding='utf-8')
