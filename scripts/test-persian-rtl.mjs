import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const source = fs.readFileSync(new URL('../extensions/persian-rtl/assets/persian-rtl.js', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../extensions/persian-rtl/assets/persian-rtl.css', import.meta.url), 'utf8');

let checks = 0;
function check(value, message) {
  assert.ok(value, message);
  checks++;
}

// CSS contract (static): per-block direction, logical list/quote geometry,
// LTR Markdown tables, composer override, and every rule scoped under the
// built-in toggle so switching it off removes the styling.
check(css.includes('--persian-rtl-font:'), 'CSS defines the chat font variable');
check(css.includes('Vazirmatn-Variable.ttf'), 'CSS loads the bundled Vazirmatn variable font');
check(css.includes(".msg-body p[dir='rtl']"), 'CSS styles RTL blocks by their own dir');
check(css.includes(".msg-body p[dir='ltr']"), 'CSS styles LTR blocks by their own dir');
check(!css.includes(".msg-body[dir='rtl'] p"), 'CSS never forces descendants to the body direction (rtl body)');
check(!css.includes(".msg-body[dir='ltr'] p"), 'CSS never forces descendants to the body direction (ltr body)');
check(!/^\.msg-body/m.test(css), 'every .msg-body rule is scoped under .chat-content-rtl');
check(css.includes(".chat-content-rtl .msg-body p[dir='rtl']"), 'prose rules require the built-in RTL toggle');
check(css.includes('margin-inline-start: 1.5em') && css.includes('padding-inline-start: 1.5em'), 'CSS uses logical list spacing');
check(css.includes('margin-inline-end: 0'), 'CSS clears the physical inline-end list margin');
check(css.includes('border-inline-start:') && css.includes('padding-inline-start: 0.85em'), 'CSS uses logical blockquote border/padding');
check(css.includes('.msg-body table') && css.includes('direction: ltr'), 'CSS keeps Markdown tables LTR in RTL chat');
check(css.includes("table td[dir='rtl']"), 'CSS aligns RTL table cells by their own dir');
check(css.includes("textarea#msg[dir='ltr']"), 'CSS outranks the Core composer rule via the dir attribute');
check(css.includes('direction: ltr !important'), 'protected-output rules outrank per-block [dir] rules');
check(css.includes('.csv-table') && css.includes('.skill-file-path'), 'CSS protection covers CSV tables and skill file paths');
check(source.includes('.csv-table'), 'script excludes CSV tables from classification');
check(source.includes('releaseSubtree'), 'script releases ownership for nodes leaving the transcript');
check(source.includes('061C'), 'first-strong fallback treats ARABIC LETTER MARK as strong');

// Minimal stand-ins for the Core rules the extension has to cooperate with
// (static/style.css `.chat-content-rtl` block and the base physical rules),
// loaded before the extension stylesheet just like in the real app shell.
const coreCss = `
.chat-content-rtl .msg-row { direction: rtl; text-align: right; unicode-bidi: plaintext; }
.chat-content-rtl .msg-body { text-align: start; }
.chat-content-rtl .msg-body th { text-align: right; }
.chat-content-rtl textarea#msg { direction: rtl; text-align: right; unicode-bidi: plaintext; }
.chat-content-rtl .msg-body ul { margin: 6px 1.5em 10px 0; padding: 0 1.5em 0 0; }
.msg-body ul { margin: 6px 0 10px 20px; }
.chat-content-rtl .msg-body blockquote { border-left: 0; border-right: 3px solid blue; padding-left: 0; padding-right: 14px; }
.msg-body blockquote { border-left: 3px solid blue; padding-left: 14px; }
.chat-content-rtl .msg-body table { direction: ltr; text-align: left; unicode-bidi: isolate; }
.chat-content-rtl .msg-body table th { direction: ltr; text-align: left; }
.chat-content-rtl .msg-body pre, .chat-content-rtl .msg-body code, .chat-content-rtl .msg-body .code-block *, .chat-content-rtl .msg-body pre * { direction: ltr; text-align: left; unicode-bidi: isolate; }
.chat-content-rtl .msg-body .katex, .chat-content-rtl .msg-body .diff-block *, .chat-content-rtl .msg-body .csv-table-wrap, .chat-content-rtl .msg-body .csv-table, .chat-content-rtl .msg-body .csv-table * { direction: ltr; text-align: left; unicode-bidi: isolate; }
.chat-content-rtl .tool-call-group-body, .chat-content-rtl .tool-result * { direction: ltr; text-align: left; unicode-bidi: isolate; }
`;
// jsdom's CSS parser does not need the @font-face block, and dropping it
// keeps the injected sheet to the cascade rules under test.
const extCss = css.replace(/@font-face\s*{[^}]*}/, '');

const dom = new JSDOM(`<!doctype html>
<html class="chat-content-rtl">
<head><style>${coreCss}</style><style>${extCss}</style></head>
<body>
  <aside class="settings-panel">
    <h2>تنظیمات کلی برنامه و حساب کاربری</h2>
    <p>این پاراگراف فارسی بیرون از چت است و نباید دست بخورد.</p>
  </aside>
  <div id="chat">
    <div class="messages">
      <div class="msg-row">
        <div class="msg-body">
          <p>API ما هر ماه گزارش فروش را می‌سازد و برای تیم ارسال می‌کند.</p>
          <h2 id="digit-heading">۳. Time Series — «No Matching Data»</h2>
          <p>This paragraph is plain English prose about monthly reports.</p>
          <ul>
            <li>January: مجموع فروش در این ماه ثبت شد.
              <ul><li>هفته اول: روند رشد مثبت بود.</li></ul>
            </li>
            <li>February: این ماه با رشد همراه بود.</li>
          </ul>
          <blockquote>نکته: اعداد جدول بر اساس دلار محاسبه شده‌اند.</blockquote>
          <div class="code-block"><p dir="rtl" id="protected-p">Protected paragraph with a preset direction attribute inside a code block.</p></div>
          <table class="csv-table"><tbody><tr><td id="csv-fa">جمع فروش</td><td dir="rtl" id="csv-pre">بودجهٔ ماه</td><td>January</td></tr></tbody></table>
          <table id="md-table"><tbody><tr><td>January</td><td id="md-fa-cell">جمع فروش</td></tr></tbody></table>
          <p id="repo-p">این پاراگراف جابه‌جا می‌شود و باید بعد از خاموش شدن تاگل به حالت اول برگردد.</p>
          <p id="detach-p">این پاراگراف از دام جدا می‌شود و پیش از بازگشت باید پاک شده باشد.</p>
          <pre><code>const total = 42;</code></pre>
        </div>
      </div>
      <div class="msg-row">
        <div class="msg-body">
          <p>This quarterly operations review summarizes delivery performance across all active projects and lists the open risks for the next planning cycle in detail.</p>
          <h2 id="en-heading">Quarterly Operations Review</h2>
          <h3 id="en-digit-heading">3. Persian ۳ note</h3>
          <p>گزارش این هفته آماده است و همه اعداد آن بررسی شده‌اند.</p>
          <p>Another English paragraph follows with notes on staffing, budgets, timelines, and the remaining questions for the team to resolve together.</p>
          <p dir="ltr" id="pre-ltr">This English paragraph arrived with a preset left-to-right direction attribute from the renderer and plenty of plain Latin words inside it.</p>
          <p dir="auto" id="pre-auto">گزارش فارسی با جهت خودکار از قبل آمده است.</p>
          <p id="ext-p">Another plain English paragraph used for the external writer case in this fixture with enough Latin words to stay left to right here.</p>
        </div>
      </div>
    </div>
    <div class="composer-box"><textarea id="msg">Hello team, here is the draft</textarea></div>
  </div>
</body>
</html>`, { url: 'http://localhost/', runScripts: 'outside-only' });

const { window } = dom;
const { document } = window;
const computed = (el) => window.getComputedStyle(el);
window.eval(source);
// The extension queues work through a 90ms debounced flush.
const settle = () => new Promise((resolve) => setTimeout(resolve, 250));
await settle();

const bodies = [...document.querySelectorAll('.msg-body')];
const body = bodies[0];
const englishBody = bodies[1];
check(body?.getAttribute('dir') === 'rtl', 'mixed Persian message body resolves RTL');
check(englishBody?.getAttribute('dir') === 'ltr', 'mostly English message body resolves LTR');

const paragraphs = [...body.querySelectorAll(':scope > p')];
check(paragraphs[0]?.getAttribute('dir') === 'rtl', 'Persian paragraph starting with API resolves RTL');
check(paragraphs[1]?.getAttribute('dir') === 'ltr', 'plain English paragraph resolves LTR');

// Effective style, not just attributes: each block follows its own dir even
// when the aggregate body direction disagrees (both polarities).
check(computed(paragraphs[1]).direction === 'ltr' && computed(paragraphs[1]).textAlign === 'left',
  'English paragraph in an RTL body computes LTR/left');
const persianInEnglish = englishBody.querySelectorAll('p')[1];
check(persianInEnglish?.getAttribute('dir') === 'rtl', 'Persian paragraph in an English body resolves RTL');
check(computed(persianInEnglish).direction === 'rtl' && computed(persianInEnglish).textAlign === 'right',
  'Persian paragraph in an LTR body computes RTL/right');

const digitHeading = document.getElementById('digit-heading');
check(digitHeading?.getAttribute('dir') === 'rtl',
  'English heading with a Persian number in an RTL message resolves RTL');
check(digitHeading && computed(digitHeading).direction === 'rtl' && computed(digitHeading).textAlign === 'right',
  'Persian-numbered heading computes RTL/right');
const enHeading = document.getElementById('en-heading');
check(enHeading?.getAttribute('dir') === 'ltr', 'pure English heading in an LTR message stays LTR');
const enDigitHeading = document.getElementById('en-digit-heading');
check(enDigitHeading?.getAttribute('dir') === 'ltr',
  'heading with a Persian digit in an LTR message stays LTR');

const items = [...body.querySelectorAll('li')];
check(items.length === 3 && items.every((li) => li.getAttribute('dir') === 'rtl'), 'list items including nested ones resolve RTL');
check(computed(items[0]).direction === 'rtl' && computed(items[0]).textAlign === 'right', 'Persian list item computes RTL/right');
const list = body.querySelector(':scope > ul');
check(list?.getAttribute('dir') === 'rtl', 'the list itself carries its direction');
check(computed(list).marginInlineStart === '1.5em', 'list spacing starts on the inline-start side');

const quote = body.querySelector('blockquote');
check(quote?.getAttribute('dir') === 'rtl', 'Persian blockquote resolves RTL');
check(computed(quote).direction === 'rtl' && computed(quote).textAlign === 'right', 'blockquote computes RTL/right');

const table = document.getElementById('md-table');
check(table !== null, 'fixture table is present');
check(table?.getAttribute('dir') === null, 'extension leaves table direction to CSS (LTR), not a dir attribute');
check(computed(table).direction === 'ltr', 'table computes LTR inside an RTL message');
const persianCell = document.getElementById('md-fa-cell');
check(persianCell?.getAttribute('dir') === 'rtl', 'Persian table cell resolves RTL');
check(computed(persianCell).textAlign === 'right', 'Persian table cell computes right-aligned inside the LTR table');

const code = body.querySelector('pre code');
check(code !== null && code.getAttribute('dir') === null && code.closest('pre')?.getAttribute('dir') === null, 'code blocks are not given a direction');

// Protected output: a pre-existing dir attribute inside a code block keeps
// its authored attribute but computes LTR through the protection rules.
const protectedP = document.getElementById('protected-p');
check(protectedP?.getAttribute('dir') === 'rtl', 'protected paragraph keeps its authored attribute');
check(computed(protectedP).direction === 'ltr' && computed(protectedP).textAlign === 'left',
  'protected paragraph computes LTR/left despite its dir=rtl attribute');

// CSV tables are never classified, and a preset dir on a CSV cell still
// computes LTR through the protection rules.
const csvFa = document.getElementById('csv-fa');
check(csvFa?.getAttribute('dir') === null, 'Persian CSV cell is not classified');
check(computed(csvFa).direction === 'ltr' && computed(csvFa).textAlign === 'left', 'CSV cell computes LTR/left');
const csvPre = document.getElementById('csv-pre');
check(computed(csvPre).direction === 'ltr' && computed(csvPre).textAlign === 'left',
  'CSV cell with a preset dir=rtl still computes LTR/left');

// Pre-existing attributes at boot: matching values and overwritten values.
const preLtr = document.getElementById('pre-ltr');
const preAuto = document.getElementById('pre-auto');
const extP = document.getElementById('ext-p');
const repoP = document.getElementById('repo-p');
const detachP = document.getElementById('detach-p');
check(preLtr?.getAttribute('dir') === 'ltr', 'preset dir=ltr English paragraph stays ltr');
check(preAuto?.getAttribute('dir') === 'rtl', 'preset dir=auto Persian paragraph is overwritten to rtl');
check(extP?.getAttribute('dir') === 'ltr', 'plain paragraph with no preset dir is classified ltr');
check(repoP?.getAttribute('dir') === 'rtl' && detachP?.getAttribute('dir') === 'rtl', 'reparent/detach fixture paragraphs classify rtl');

// Chat-only boundary: blocks outside every .msg-body keep their attributes.
const outsideHeading = document.querySelector('.settings-panel h2');
const outsideParagraph = document.querySelector('.settings-panel p');
check(outsideHeading?.getAttribute('dir') === null, 'settings heading outside chat is not classified');
check(outsideParagraph?.getAttribute('dir') === null, 'settings paragraph outside chat is not classified');

// Composer: first-strong direction wins over the Core rtl rule, both ways.
const composer = document.querySelector('textarea#msg');
check(composer?.getAttribute('dir') === 'ltr', 'English composer draft resolves LTR');
check(computed(composer).direction === 'ltr' && computed(composer).textAlign === 'left',
  'composer computes LTR/left for an English-first draft despite the Core rule');
composer.value = 'سلام، این پیش‌نویس فارسی است';
composer.dispatchEvent(new window.Event('input', { bubbles: true }));
check(composer?.getAttribute('dir') === 'rtl', 'Persian composer draft resolves RTL on input');
check(computed(composer).direction === 'rtl' && computed(composer).textAlign === 'right',
  'composer computes RTL/right for a Persian-first draft');

// Native first-strong contract: weak/neutral prefixes (digits, punctuation)
// are skipped, directional marks are strong, and supplementary-plane
// RTL-script letters count as strong RTL.
const composerCases = [
  ['\u06F1 hello world draft', 'ltr', 'Persian digit prefix is weak, Latin first strong wins LTR'],
  ['\u060C hello world draft', 'ltr', 'Arabic comma prefix is neutral, Latin first strong wins LTR'],
  ['\u200Fhello world draft', 'rtl', 'RIGHT-TO-LEFT MARK is strong RTL'],
  ['\u200E\u0633\u0644\u0627\u0645 \u062F\u0646\u06CC\u0627', 'ltr', 'LEFT-TO-RIGHT MARK is strong LTR before Arabic-script letters'],
  ['\u{1E900} hello world draft', 'rtl', 'supplementary-plane Adlam letter is strong RTL'],
  ['123 \u0633\u0644\u0627\u0645 \u062F\u0646\u06CC\u0627', 'rtl', 'digits are weak, Persian letter is first strong RTL'],
  ['\u05E9\u05DC\u05D5\u05DD hello world', 'rtl', 'Hebrew letters are strong RTL'],
  ['\u061Chello world draft', 'rtl', 'ARABIC LETTER MARK is strong RTL (AL) despite not being a letter'],
  ['\u05BEhello world draft', 'rtl', 'Hebrew maqaf is strong RTL (R) despite being punctuation'],
  ['\u202Bhello world draft', 'ltr', 'RLE embedding control is not decisive; the Latin letter decides LTR'],
  ['\u202A\u0633\u0644\u0627\u0645 \u062F\u0646\u06CC\u0627', 'rtl', 'LRE embedding control is not decisive; the Persian letter decides RTL'],
];
for (const [value, dir, label] of composerCases) {
  composer.value = value;
  composer.dispatchEvent(new window.Event('input', { bubbles: true }));
  check(composer.getAttribute('dir') === dir, label);
  check(computed(composer).direction === dir, `${label} (computed)`);
  check(computed(composer).textAlign === (dir === 'rtl' ? 'right' : 'left'), `${label} (alignment)`);
}

// Strong non-letters a letter-only classifier would miss: Roman numerals
// (letter numbers, bidi L) and circled Latin letters (bidi L) are strong
// LTR even as the only characters in the draft.
for (const [value, label] of [
  ['\u2160', 'Roman numeral I alone is strong LTR'],
  ['\u2163', 'Roman numeral IV alone is strong LTR'],
  ['\u24B6', 'circled Latin capital A alone is strong LTR'],
  ['\u{1F150}', 'negative circled Latin capital A alone is strong LTR'],
  ['\u{1F169}', 'negative circled Latin capital Z alone is strong LTR (full A–Z range)'],
  ['\u{1F170}', 'negative squared Latin capital A alone is strong LTR'],
]) {
  composer.value = value;
  composer.dispatchEvent(new window.Event('input', { bubbles: true }));
  check(composer.getAttribute('dir') === 'ltr', label);
  check(computed(composer).direction === 'ltr', `${label} (computed)`);
  check(computed(composer).textAlign === 'left', `${label} (alignment)`);
}

// Truly weak-only drafts keep the intentional active-mode RTL default.
for (const value of ['12345', '!!!']) {
  composer.value = value;
  composer.dispatchEvent(new window.Event('input', { bubbles: true }));
  check(composer.getAttribute('dir') === 'rtl', `weak-only draft ${JSON.stringify(value)} keeps the active RTL default`);
}

// Streaming via text-node mutations on an existing paragraph (the Core
// non-fade writer appends text nodes). Appending substantial Persian text
// to the plain English paragraph must reclassify it.
paragraphs[1].appendChild(document.createTextNode(' و این ادامهٔ فارسی است که پس از بارگذاری صفحه به پاراگراف افزوده شده است.'));
await settle();
check(paragraphs[1]?.getAttribute('dir') === 'rtl', 'appended Persian text node reclassifies the paragraph');
check(computed(paragraphs[1]).direction === 'rtl', 'reclassified paragraph computes RTL');

// Streaming via characterData on an existing text node.
const englishPara = englishBody.querySelectorAll('p')[0];
englishPara.firstChild.appendData(' و این بخش فارسی تازه با ویرایش مستقیم متن موجود اضافه شده است.');
await settle();
check(englishPara?.getAttribute('dir') === 'rtl', 'appendData on an existing text node reclassifies the paragraph');

// Removing the Persian text node from a mixed paragraph flips it back.
const mixed = document.createElement('p');
mixed.appendChild(document.createTextNode('This paragraph starts as ordinary English status text for the whole team. '));
const persianTail = document.createTextNode('و این پایان فارسی آن است که باید حذف شود تا جهت برگردد.');
mixed.appendChild(persianTail);
englishBody.appendChild(mixed);
await settle();
check(mixed?.getAttribute('dir') === 'rtl', 'mixed paragraph with a Persian tail resolves RTL');
mixed.removeChild(persianTail);
await settle();
check(mixed?.getAttribute('dir') === 'ltr', 'removing the Persian text node reclassifies the paragraph LTR');

// Explicit text-node replacement (replaceChild) reclassifies too.
const replaceP = document.createElement('p');
replaceP.textContent = 'Plain English replacement source paragraph for the whole team today.';
englishBody.appendChild(replaceP);
await settle();
check(replaceP?.getAttribute('dir') === 'ltr', 'replacement source paragraph starts ltr');
replaceP.replaceChild(
  document.createTextNode('و این جایگزینی فارسی است که باید جهت پاراگراف را عوض کند.'),
  replaceP.firstChild,
);
await settle();
check(replaceP?.getAttribute('dir') === 'rtl', 'replaceChild with a Persian text node reclassifies rtl');

// Removing the only text node leaves no stale owned direction behind.
const emptyP = document.createElement('p');
const onlyNode = document.createTextNode('متن فارسی تنها متن این پاراگراف است.');
emptyP.appendChild(onlyNode);
body.appendChild(emptyP);
await settle();
check(emptyP?.getAttribute('dir') === 'rtl', 'single-node Persian paragraph resolves rtl');
emptyP.removeChild(onlyNode);
await settle();
check(emptyP?.getAttribute('dir') === null, 'removing all text restores the original absent dir');

// Whole-element insertion (the original streaming case) still works.
const late = document.createElement('p');
late.textContent = 'پیام تازه که بعد از بارگذاری صفحه رسیده است.';
body.appendChild(late);
await settle();
check(late.getAttribute('dir') === 'rtl', 'streamed Persian paragraph resolves RTL via observer');

// A block inserted inside #chat but outside any .msg-body stays untouched.
const stray = document.createElement('p');
stray.textContent = 'این پاراگراف بیرون از بدنهٔ پیام است و نباید جهت بگیرد.';
document.querySelector('#chat').appendChild(stray);
await settle();
check(stray.getAttribute('dir') === null, 'paragraph outside .msg-body inside #chat is not classified');

// Bounded churn while RTL stays enabled: repeated Markdown-style
// innerHTML replacements and a whole-row removal. Each discarded
// generation must be released (its original dir restored) instead of
// being retained by the ownership map, while live nodes keep theirs.
const churnRow = document.createElement('div');
churnRow.className = 'msg-row';
const churnBody = document.createElement('div');
churnBody.className = 'msg-body';
churnRow.appendChild(churnBody);
document.querySelector('.messages').appendChild(churnRow);
let previousChurnP = null;
for (let generation = 0; generation < 12; generation++) {
  churnBody.innerHTML = '<p dir="auto">متن فارسی جایگزین‌شده در این نسل از بدنهٔ پیام است و باید طبقه‌بندی شود.</p>';
  await settle();
  const currentChurnP = churnBody.querySelector('p');
  check(currentChurnP?.getAttribute('dir') === 'rtl', `churn generation ${generation} classified rtl`);
  if (previousChurnP) {
    check(previousChurnP.getAttribute('dir') === 'auto', `discarded churn generation ${generation - 1} released and restored`);
  }
  previousChurnP = currentChurnP;
}
churnRow.remove();
await settle();
check(previousChurnP?.getAttribute('dir') === 'auto', 'whole-row removal releases and restores the discarded generation');
check(preAuto?.getAttribute('dir') === 'rtl', 'live retained node keeps its owned dir through churn');

// An unowned wrapper can contain owned descendants. Removing the wrapper
// must restore those descendants before toggle-off, not leave them in the
// ownership map until the extension is turned off.
const wrapper = document.createElement('div');
const wrapperP = document.createElement('p');
wrapperP.textContent = 'پاراگراف فارسی داخل یک wrapper بدون dir که باید هنگام حذف برگردد.';
wrapper.appendChild(wrapperP);
body.appendChild(wrapper);
await settle();
check(wrapperP.getAttribute('dir') === 'rtl', 'paragraph inside an unowned wrapper resolves rtl');
wrapper.remove();
await settle();
check(wrapperP.getAttribute('dir') === null,
  'removing an unowned wrapper restores its owned descendant before toggle-off');

// The Markdown-table fixture owns its Persian cell while the table itself
// stays unowned. Removing the table must release that cell too.
check(persianCell?.getAttribute('dir') === 'rtl', 'table cell is owned before table removal');
table.remove();
await settle();
check(persianCell?.getAttribute('dir') === null,
  'removing an unowned table restores its owned cell before toggle-off');

// Replacing a message body's contents also removes a table wrapper; the
// discarded cell must be restored, not retained until toggle-off.
const replacementRow = document.createElement('div');
replacementRow.className = 'msg-row';
const replacementBody = document.createElement('div');
replacementBody.className = 'msg-body';
replacementBody.innerHTML = '<table><tbody><tr><td>جمع فروش در جدول جایگزین</td></tr></tbody></table>';
replacementRow.appendChild(replacementBody);
document.querySelector('.messages').appendChild(replacementRow);
await settle();
const replacedCell = replacementBody.querySelector('td');
check(replacedCell?.getAttribute('dir') === 'rtl', 'table cell in a new message body resolves rtl');
replacementBody.innerHTML = '<p>محتوای جایگزین پیام پس از حذف جدول.</p>';
await settle();
check(replacedCell?.getAttribute('dir') === null,
  'replacing a message body restores the removed table cell before toggle-off');
replacementRow.remove();
await settle();

// Unrelated removals outside the chat must not disturb live owned nodes.
const outside = document.createElement('div');
outside.innerHTML = '<p>محتوای فارسی بیرون از چت که نباید طبقه‌بندی شود.</p>';
document.querySelector('.settings-panel').appendChild(outside);
await settle();
check(outside.querySelector('p')?.getAttribute('dir') === null, 'outside-chat wrapper stays unclassified');
outside.remove();
await settle();
check(preAuto?.getAttribute('dir') === 'rtl',
  'unrelated outside-chat removal leaves live owned nodes intact');

// Ownership setup while still active: a later external writer overwrites
// one element, another is reparented out of its message body, and a third
// is detached from the document entirely.
extP.setAttribute('dir', 'rtl');
document.querySelector('.settings-panel').appendChild(repoP);
detachP.remove();
await settle();

// Built-in toggle off: the extension restores the original attribute state
// of every element it changed, styles stop applying (scoped CSS), and it
// stays inert until re-enabled.
document.documentElement.classList.remove('chat-content-rtl');
await settle();
check(body?.getAttribute('dir') === null, 'toggle off removes the body dir the extension set');
check(paragraphs[0]?.getAttribute('dir') === null, 'toggle off removes block dir attributes');
check(list?.getAttribute('dir') === null && quote?.getAttribute('dir') === null, 'toggle off removes list and quote dir attributes');
check(composer?.getAttribute('dir') === null, 'toggle off removes the composer dir attribute');
check(preLtr?.getAttribute('dir') === 'ltr', 'pre-existing matching dir is retained, not deleted');
check(preAuto?.getAttribute('dir') === 'auto', 'overwritten dir=auto is restored on toggle off');
check(extP?.getAttribute('dir') === 'rtl', 'later external dir value is preserved on toggle off');
check(repoP?.getAttribute('dir') === null, 'node moved out of .msg-body is restored on toggle off');
check(detachP?.getAttribute('dir') === null, 'detached node is restored while detached');
const whileOff = document.createElement('p');
whileOff.textContent = 'پیام فارسی در حالت خاموش نباید جهت بگیرد.';
body.appendChild(whileOff);
body.appendChild(detachP);
composer.value = 'متن فارسی در حالت خاموش';
composer.dispatchEvent(new window.Event('input', { bubbles: true }));
await settle();
check(whileOff.getAttribute('dir') === null, 'extension stays inert while the toggle is off');
check(detachP?.getAttribute('dir') === null, 'detached-then-reinserted node stays restored while inactive');
check(composer?.getAttribute('dir') === null, 'composer is not classified while the toggle is off');

// Toggle back on: everything is classified again, composer included.
document.documentElement.classList.add('chat-content-rtl');
await settle();
check(body?.getAttribute('dir') === 'rtl', 'toggle back on reclassifies the message body');
check(paragraphs[0]?.getAttribute('dir') === 'rtl', 'toggle back on reclassifies blocks');
check(composer?.getAttribute('dir') === 'rtl', 'toggle back on classifies the Persian composer draft');
check(preAuto?.getAttribute('dir') === 'rtl', 'toggle back on overwrites the restored dir=auto again');
check(detachP?.getAttribute('dir') === 'rtl', 'toggle back on reclassifies the reinserted node');
check(repoP?.getAttribute('dir') === null, 'node reparented outside .msg-body is not reclassified on toggle-on');
check(outsideHeading?.getAttribute('dir') === null, 'outside-chat heading still untouched after re-enable');

// The app can replace the chat root after boot (session load, hydration,
// soft navigation). The extension must keep watching the document instead
// of staying attached to the original #chat node.
const oldChat = document.getElementById('chat');
const replacement = document.createElement('div');
replacement.id = 'chat';
replacement.innerHTML = `
  <div class="messages">
    <div class="msg-row">
      <div class="msg-body"><p id="late-root-p">این پیام بعد از جایگزینی ریشهٔ چت باید راست‌به‌چپ شود.</p></div>
    </div>
  </div>`;
oldChat.replaceWith(replacement);
await settle();
check(replacement.querySelector('.msg-body')?.getAttribute('dir') === 'rtl',
  'message added after the chat root is replaced resolves RTL');
check(document.getElementById('late-root-p')?.getAttribute('dir') === 'rtl',
  'block in a replaced chat root resolves RTL');

const lateP = document.createElement('p');
lateP.id = 'late-stream-p';
lateP.textContent = 'متن استریم‌شده پس از جایگزینی ریشه هم باید جهت بگیرد.';
replacement.querySelector('.msg-body').appendChild(lateP);
await settle();
check(lateP.getAttribute('dir') === 'rtl', 'streaming text in a replaced chat root resolves RTL');

console.log(`persian-rtl: ${checks} checks passed`);
