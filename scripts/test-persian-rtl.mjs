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
          <p>This paragraph is plain English prose about monthly reports.</p>
          <ul>
            <li>January: مجموع فروش در این ماه ثبت شد.
              <ul><li>هفته اول: روند رشد مثبت بود.</li></ul>
            </li>
            <li>February: این ماه با رشد همراه بود.</li>
          </ul>
          <blockquote>نکته: اعداد جدول بر اساس دلار محاسبه شده‌اند.</blockquote>
          <table><tbody><tr><td>January</td><td>جمع فروش</td></tr></tbody></table>
          <pre><code>const total = 42;</code></pre>
        </div>
      </div>
      <div class="msg-row">
        <div class="msg-body">
          <p>This quarterly operations review summarizes delivery performance across all active projects and lists the open risks for the next planning cycle in detail.</p>
          <p>گزارش این هفته آماده است و همه اعداد آن بررسی شده‌اند.</p>
          <p>Another English paragraph follows with notes on staffing, budgets, timelines, and the remaining questions for the team to resolve together.</p>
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

const items = [...body.querySelectorAll('li')];
check(items.length === 3 && items.every((li) => li.getAttribute('dir') === 'rtl'), 'list items including nested ones resolve RTL');
check(computed(items[0]).direction === 'rtl' && computed(items[0]).textAlign === 'right', 'Persian list item computes RTL/right');
const list = body.querySelector(':scope > ul');
check(list?.getAttribute('dir') === 'rtl', 'the list itself carries its direction');
check(computed(list).marginInlineStart === '1.5em', 'list spacing starts on the inline-start side');

const quote = body.querySelector('blockquote');
check(quote?.getAttribute('dir') === 'rtl', 'Persian blockquote resolves RTL');
check(computed(quote).direction === 'rtl' && computed(quote).textAlign === 'right', 'blockquote computes RTL/right');

const table = body.querySelector('table');
check(table !== null, 'fixture table is present');
check(table?.getAttribute('dir') === null, 'extension leaves table direction to CSS (LTR), not a dir attribute');
check(computed(table).direction === 'ltr', 'table computes LTR inside an RTL message');
const persianCell = [...body.querySelectorAll('td')][1];
check(persianCell?.getAttribute('dir') === 'rtl', 'Persian table cell resolves RTL');
check(computed(persianCell).textAlign === 'right', 'Persian table cell computes right-aligned inside the LTR table');

const code = body.querySelector('pre code');
check(code !== null && code.getAttribute('dir') === null && code.closest('pre')?.getAttribute('dir') === null, 'code blocks are not given a direction');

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

// Built-in toggle off: the extension restores every dir attribute it owns,
// styles stop applying (scoped CSS), and it stays inert until re-enabled.
document.documentElement.classList.remove('chat-content-rtl');
await settle();
check(body?.getAttribute('dir') === null, 'toggle off removes the body dir the extension set');
check(paragraphs[0]?.getAttribute('dir') === null, 'toggle off removes block dir attributes');
check(list?.getAttribute('dir') === null && quote?.getAttribute('dir') === null, 'toggle off removes list and quote dir attributes');
check(composer?.getAttribute('dir') === null, 'toggle off removes the composer dir attribute');
const whileOff = document.createElement('p');
whileOff.textContent = 'پیام فارسی در حالت خاموش نباید جهت بگیرد.';
body.appendChild(whileOff);
composer.value = 'متن فارسی در حالت خاموش';
composer.dispatchEvent(new window.Event('input', { bubbles: true }));
await settle();
check(whileOff.getAttribute('dir') === null, 'extension stays inert while the toggle is off');
check(composer?.getAttribute('dir') === null, 'composer is not classified while the toggle is off');

// Toggle back on: everything is classified again, composer included.
document.documentElement.classList.add('chat-content-rtl');
await settle();
check(body?.getAttribute('dir') === 'rtl', 'toggle back on reclassifies the message body');
check(paragraphs[0]?.getAttribute('dir') === 'rtl', 'toggle back on reclassifies blocks');
check(composer?.getAttribute('dir') === 'rtl', 'toggle back on classifies the Persian composer draft');
check(outsideHeading?.getAttribute('dir') === null, 'outside-chat heading still untouched after re-enable');

console.log(`persian-rtl: ${checks} checks passed`);
