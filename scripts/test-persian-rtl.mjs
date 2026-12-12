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

// CSS contract: chat font variable, mirrored lists/quotes, LTR Markdown tables.
check(css.includes('--persian-rtl-font:'), 'CSS defines the chat font variable');
check(css.includes('Vazirmatn-Variable.ttf'), 'CSS loads the bundled Vazirmatn variable font');
check(css.includes(".msg-body[dir='rtl'] ul"), 'CSS scopes mirrored lists to RTL chat blocks');
check(css.includes('margin: 6px 1.5em 10px 0'), 'CSS mirrors list spacing to the right');
check(css.includes(".msg-body[dir='rtl'] blockquote"), 'CSS mirrors blockquote rules in RTL chat blocks');
check(css.includes(".msg-body[dir='rtl'] table") && css.includes('direction: ltr'), 'CSS keeps Markdown tables LTR in RTL chat');

const dom = new JSDOM(`<!doctype html>
<html class="chat-content-rtl">
<body>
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
          <table><tbody><tr><td>January</td><td>12400</td></tr></tbody></table>
          <pre><code>const total = 42;</code></pre>
        </div>
      </div>
    </div>
    <div class="composer-box"><textarea id="msg"></textarea></div>
  </div>
</body>
</html>`, { url: 'http://localhost/', runScripts: 'outside-only' });

const { window } = dom;
const { document } = window;
window.eval(source);
// The extension queues work through a 90ms debounced flush.
await new Promise((resolve) => setTimeout(resolve, 250));

const body = document.querySelector('.msg-body');
check(body?.getAttribute('dir') === 'rtl', 'mixed Persian message body resolves RTL');

const paragraphs = [...document.querySelectorAll('.msg-body p')];
check(paragraphs[0]?.getAttribute('dir') === 'rtl', 'Persian paragraph starting with API resolves RTL');
check(paragraphs[1]?.getAttribute('dir') === 'ltr', 'plain English paragraph resolves LTR');

const items = [...document.querySelectorAll('.msg-body li')];
check(items.length === 3 && items.every((li) => li.getAttribute('dir') === 'rtl'), 'list items including nested ones resolve RTL');

const quote = document.querySelector('.msg-body blockquote');
check(quote?.getAttribute('dir') === 'rtl', 'Persian blockquote resolves RTL');

const table = document.querySelector('.msg-body table');
check(table !== null, 'fixture table is present');
check(table?.getAttribute('dir') === null, 'extension leaves table direction to CSS (LTR), not a dir attribute');

const code = document.querySelector('.msg-body pre code');
check(code !== null && code.getAttribute('dir') === null && code.closest('pre')?.getAttribute('dir') === null, 'code blocks are not given a direction');

const composer = document.querySelector('textarea#msg');
check(composer?.getAttribute('dir') === 'auto', 'composer uses dir=auto');

// Streaming: append a new Persian paragraph after boot; the observer must catch it.
const late = document.createElement('p');
late.textContent = 'پیام تازه که بعد از بارگذاری صفحه رسیده است.';
body.appendChild(late);
await new Promise((resolve) => setTimeout(resolve, 250));
check(late.getAttribute('dir') === 'rtl', 'streamed Persian paragraph resolves RTL via observer');

console.log(`persian-rtl: ${checks} checks passed`);
