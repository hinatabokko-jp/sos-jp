function showPage(page) {
  var sections = document.querySelectorAll('section');
  for (var i = 0; i < sections.length; i++) {
    sections[i].classList.add('hidden');
  }
  document.getElementById('page-' + page).classList.remove('hidden');
  
  var navButtons = document.querySelectorAll('.nav button');
  for (var i = 0; i < navButtons.length; i++) {
    navButtons[i].classList.remove('active');
  }
  document.getElementById('nav-' + page).classList.add('active');
  window.scrollTo(0, 0);
}

function willNext(step) {
  for (var i = 1; i <= 5; i++) {
    document.getElementById('will-step' + i).classList.add('hidden');
  }
  document.getElementById('will-step' + step).classList.remove('hidden');
  
  var steps = document.querySelectorAll('.step');
  for (var i = 0; i < steps.length; i++) {
    steps[i].classList.toggle('active', i + 1 === step);
  }
}

function addProperty() {
  var div = document.createElement('div');
  div.className = 'property-item';
  div.innerHTML = '<label>財産の種類</label>' +
    '<select class="p-type">' +
      '<option value="">選択してください</option>' +
      '<option value="預貯金">預貯金</option>' +
      '<option value="不動産（土地）">不動産（土地）</option>' +
      '<option value="不動産（建物）">不動産（建物）</option>' +
      '<option value="有価証券">有価証券（株・投資信託など）</option>' +
      '<option value="生命保険">生命保険</option>' +
      '<option value="動産（車・貴金属など）">動産（車・貴金属など）</option>' +
      '<option value="その他">その他</option>' +
    '</select>' +
    '<label>詳細（金融機関名・住所・番号など）</label>' +
    '<input type="text" class="p-detail" placeholder="例：○○銀行 普通預金 口座番号...">' +
    '<label>目安の金額・評価額（任意）</label>' +
    '<input type="text" class="p-value" placeholder="例：約500万円">' +
    '<button class="btn secondary" style="margin-top:0.5rem;font-size:0.9em;padding:0.4rem 0.8rem;" onclick="this.parentElement.remove()">削除</button>';
  document.getElementById('property-list').appendChild(div);
}

function addHeir() {
  var div = document.createElement('div');
  div.className = 'property-item';
  div.innerHTML = '<label>相続人の氏名</label>' +
    '<input type="text" class="h-name" placeholder="例：山田 太郎">' +
    '<label>続柄</label>' +
    '<input type="text" class="h-relation" placeholder="例：長男">' +
    '<label>渡す財産・割合</label>' +
    '<textarea class="h-content" placeholder="例：預貯金の全額、○○の土地"></textarea>' +
    '<button class="btn secondary" style="margin-top:0.5rem;font-size:0.9em;padding:0.4rem 0.8rem;" onclick="this.parentElement.remove()">削除</button>';
  document.getElementById('heir-list').appendChild(div);
}

function generateWillPreview() {
  var name = document.getElementById('w-name').value || '（氏名）';
  var address = document.getElementById('w-address').value || '（住所）';
  var date = document.getElementById('w-date').value || '（日付）';
  var special = document.getElementById('w-special').value;
  var executor = document.getElementById('w-executor').value;
  var etc = document.getElementById('w-etc').value;

  var props = [];
  var propItems = document.querySelectorAll('#property-list .property-item');
  for (var i = 0; i < propItems.length; i++) {
    var t = propItems[i].querySelector('.p-type').value;
    var d = propItems[i].querySelector('.p-detail').value;
    var v = propItems[i].querySelector('.p-value').value;
    if (t || d) props.push({type: t, detail: d, value: v});
  }

  var heirs = [];
  var heirItems = document.querySelectorAll('#heir-list .property-item');
  for (var i = 0; i < heirItems.length; i++) {
    var n = heirItems[i].querySelector('.h-name').value;
    var r = heirItems[i].querySelector('.h-relation').value;
    var c = heirItems[i].querySelector('.h-content').value;
    if (n || c) heirs.push({name: n, relation: r, content: c});
  }

  var text = '遺言書（下書き）\n\n';
  text += '私は、' + name + '（住所：' + address + '）は、\n';
  text += '心身健全な状態で、以下の通り最後の意思を記す。\n\n';

  if (props.length > 0) {
    text += '【財産目録】\n';
    for (var i = 0; i < props.length; i++) {
      text += (i + 1) + '. ' + props[i].type + ' ' + props[i].detail + ' ' + props[i].value + '\n';
    }
    text += '\n';
  }

  if (heirs.length > 0) {
    text += '【相続の指定】\n';
    for (var i = 0; i < heirs.length; i++) {
      text += '・' + heirs[i].name + '（' + heirs[i].relation + '）に、' + heirs[i].content + 'を相続させる。\n';
    }
    text += '\n';
  }

  if (special) {
    text += '【特別な指定・遺贈】\n' + special + '\n\n';
  }

  if (executor) {
    text += '【遺言執行者】\n遺言執行者に、' + executor + 'を指定する。\n\n';
  }

  if (etc) {
    text += '【その他の要望】\n' + etc + '\n\n';
  }

  text += '以上、私の真意として記す。\n\n';
  text += '日付：' + date + '\n';
  text += '（※清書時は「令和○年○月○日」と手書きで正確に記入）\n\n';
  text += '署名：' + name + '\n';
  text += '（※清書時は戸籍通りのフルネームを手書きで署名）\n\n';
  text += '押印：［認印または実印を押す。シャチハタは使わない］\n\n';
  text += '━━━━━━━━━━━━━━━━━━━━\n';
  text += '【清書時の注意】\n';
  text += '・この文章を参考に、白紙に自分の手で全文を手書きしてください。\n';
  text += '・日付・氏名・本文すべて手書きが必須です。\n';
  text += '・修正液・修正テープは使わないでください。\n';
  text += '・財産目録を添付する場合は、各ページに署名・押印してください。\n';

  document.getElementById('will-preview').textContent = text;
  willNext(5);
}

function generateEndingPreview() {
  var message = document.getElementById('e-message').value;
  var funeral = document.getElementById('e-funeral').value;
  var pet = document.getElementById('e-pet').value;
  var digital = document.getElementById('e-digital').value;
  var etc = document.getElementById('e-etc').value;

  var text = 'エンディングノート（下書き）\n\n';
  if (message) text += '【大切な人へのメッセージ】\n' + message + '\n\n';
  if (funeral) text += '【葬儀・お別れの希望】\n' + funeral + '\n\n';
  if (pet) text += '【ペットの世話の希望】\n' + pet + '\n\n';
  if (digital) text += '【デジタル資産】\n' + digital + '\n\n';
  if (etc) text += '【その他の希望】\n' + etc + '\n\n';
  text += '日付：' + new Date().toLocaleDateString('ja-JP') + '\n';
  text += '\n※エンディングノートは法律上の効力はありませんが、大切な人の心の支えになります。';

  document.getElementById('ending-preview').textContent = text;
  document.getElementById('ending-preview-area').classList.remove('hidden');
}

function autoSave() {
  var data = {};
  var inputs = document.querySelectorAll('input, textarea, select');
  for (var i = 0; i < inputs.length; i++) {
    if (inputs[i].id) data[inputs[i].id] = inputs[i].value;
  }
  
  data.properties = [];
  var propItems = document.querySelectorAll('#property-list .property-item');
  for (var i = 0; i < propItems.length; i++) {
    data.properties.push({
      type: propItems[i].querySelector('.p-type').value,
      detail: propItems[i].querySelector('.p-detail').value,
      value: propItems[i].querySelector('.p-value').value
    });
  }
  
  data.heirs = [];
  var heirItems = document.querySelectorAll('#heir-list .property-item');
  for (var i = 0; i < heirItems.length; i++) {
    data.heirs.push({
      name: heirItems[i].querySelector('.h-name').value,
      relation: heirItems[i].querySelector('.h-relation').value,
      content: heirItems[i].querySelector('.h-content').value
    });
  }
  localStorage.setItem('endingnote_app_data', JSON.stringify(data));
}

function loadAutoSave() {
  var raw = localStorage.getItem('endingnote_app_data');
  if (!raw) return;
  try {
    var data = JSON.parse(raw);
    for (var key in data) {
      if (key === 'properties' || key === 'heirs') continue;
      var el = document.getElementById(key);
      if (el) el.value = data[key];
    }
    if (data.properties && data.properties.length > 0) {
      document.getElementById('property-list').innerHTML = '';
      for (var i = 0; i < data.properties.length; i++) {
        addProperty();
        var items = document.querySelectorAll('#property-list .property-item');
        var last = items[items.length - 1];
        last.querySelector('.p-type').value = data.properties[i].type;
        last.querySelector('.p-detail').value = data.properties[i].detail;
        last.querySelector('.p-value').value = data.properties[i].value;
      }
    }
    if (data.heirs && data.heirs.length > 0) {
      document.getElementById('heir-list').innerHTML = '';
      for (var i = 0; i < data.heirs.length; i++) {
        addHeir();
        var items = document.querySelectorAll('#heir-list .property-item');
        var last = items[items.length - 1];
        last.querySelector('.h-name').value = data.heirs[i].name;
        last.querySelector('.h-relation').value = data.heirs[i].relation;
        last.querySelector('.h-content').value = data.heirs[i].content;
      }
    }
  } catch (e) { console.error(e); }
}

document.addEventListener('input', autoSave);
window.addEventListener('DOMContentLoaded', loadAutoSave);