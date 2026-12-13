'use strict';

// Pixel lettering stays aligned with the square cells in the world.
const glyphs = {
  H: ['##.....##','##.....##','##.....##','##.....##','##.....##','##.....##','#########','#########','##.....##','##.....##','##.....##','##.....##','##.....##','##.....##'],
  A: ['...###...','..#####..','.##...##.','.##...##.','##.....##','##.....##','##.....##','#########','#########','##.....##','##.....##','##.....##','##.....##','##.....##'],
  O: ['..#####..','.#######.','##.....##','##.....##','##.....##','##.....##','##.....##','##.....##','##.....##','##.....##','##.....##','##.....##','.#######.','..#####..'],
  Q: ['..#####..','.#######.','##.....##','##.....##','##.....##','##.....##','##.....##','##.....##','##.....##','##..##.##','##...####','##....###','.#######.','..#######','.......##'],
  I: ['######','######','..##..','..##..','..##..','..##..','..##..','..##..','..##..','..##..','..##..','..##..','######','######'],
  N: ['##.....##','###....##','###....##','####...##','####...##','##.##..##','##.##..##','##..##.##','##..##.##','##...####','##...####','##....###','##....###','##.....##'],
  G: ['..#####..','.#######.','##.....##','##.....##','##.......','##.......','##..#####','##..#####','##.....##','##.....##','##.....##','##.....##','.#######.','..#####..'],
  U: ['##.....##','##.....##','##.....##','##.....##','##.....##','##.....##','##.....##','##.....##','##.....##','##.....##','##.....##','##.....##','.#######.','..#####..']
};

function drawName() {
  const canvas = document.querySelector('#name');
  const pen = canvas.getContext('2d');
  const words = profile.name.toUpperCase().split(' ');
  const marks = [];
  let left = 0;
  for (const word of words) {
    for (const char of word) {
      const glyph = glyphs[char];
      glyph.forEach((line,y) => {
        for (let x = 0; x < line.length; x++) {
          if (line[x] === '#') marks.push([left+x, y]);
        }
      });
      left += glyph[0].length + 3;
    }
    left += 6;
  }
  canvas.width = left - 9;
  canvas.height = 15;
  pen.fillStyle = '#edf5db';
  for (const [x,y] of marks) pen.fillRect(x,y,1,1);
}

const icons = {
  pad: [
    '..ccccc...ccccc..','.caaaaacccaaaaac.','caacaaaaaaaaaaaac',
    'caacaaaaaaaagaagc','ccccccaaaaaaaaaac','caacaaaaaagaagaac',
    'caacaaacccaaaaaac','caaaacc...ccaaaac','caacc.......ccaac',
    '.cc...........cc.'
  ],
  // The four motifs come from the games' mechanics.
  connection: [
    '.........ccc.', '........caaac', '........cagac', '........caaac',
    '.......c.ccc.', '......c......', '.....c.......', '....c........',
    '.ccc.........', 'caaac........', 'cagac........', 'caaac........', '.ccc.........'
  ],
  attic: [
    '...ccccccccc.', '..caaaaaaaac.', '.caaacccaaac.', '.caaccgccaac.',
    '.caaacccaaac.', '.caaacccaaac.', '.caaacacaaac.', '.caaccaacaac.',
    '.caaccccaaac.', '.caaaaaaaaac.', '..ccccccccc..', '.............', '.............'
  ],
  walk: [
    '....ccccc....', '....caaac....', '....cagac....', '....caaac....',
    '....ccccc....', '.............', '.............', 'ccccc...ccccc',
    'caaac...caaac', 'caaac...caaac', 'caaac...caaac', 'ccccc...ccccc', '.............'
  ],
  sentia: [
    '......c......','.....ccc.....','....ccacc....','...ccaagcc...',
    '..ccaaagacc..','.ccaaaaaaacc.','ccccccccccccc','..caaaaaaac..',
    '..caagggaac..','..caagagaac..','..caagagaac..','..ccccccccc..','.............'
  ],
  cartridge: [
    '.ggggggggggg.','glllllllllllg','glggggggggglg','glggggggggglg',
    'glllllllllllg','glggggggggglg','glggggggggglg','glllllllllllg',
    'ggggggggggggg','.glllllllllg.','.glglglglglg.','.ggggggggggg.'
  ],
  stick: [
    '.....ggg.....','....ggggg....','....ggggg....','.....ggg.....',
    '......l......','......g......','......g..ggg.','..ggggggggg..',
    '.glllllllllg.','ggggggggggggg','glllllllllllg','.ggggggggggg.'
  ],
  person: [
    '.....ggg.....','....ggggg....','...gglllgg...','...gglllgg...',
    '....glllg....','.....ggg.....','.............','...ggggggg...',
    '..gglllllgg..','.gglllllllgg.','.glllllllllg.','.ggggggggggg.'
  ],
  chain: [
    '.......gggg..','......ggllgg.','.....gg....gg','....gg.....gg',
    '....gg.gg..gg','......gg..gg.','.....gg..gg..','..gggg.......',
    '.gg..gggg....','gg.....gg....','gg....gg.....','.ggllgg......','..gggg.......'
  ],
  mail: [
    'ggggggggggggg','gglllllllllgg','glgglllllgglg','gllgglllggllg',
    'glllggggglllg','glllllglllllg','glllllllllllg','glllllllllllg','ggggggggggggg'
  ],
  moth: [
    '.....a.....a.....','......c...c......','cc.....c.c.....cc',
    'ccca....g....accc','.cccca..g..acccc.','.caaacacgcaacaac.',
    '..ccccccgcccccc..','....aacgggcaa....','..acccacgcaccca..',
    '..cacc..g..ccac..','..cc....a....cc..','..a...........a..'
  ],
  external: ['...ccccc','......cc','.....c.c','....c..c','...c...c','..c.....','.c......','c.......'],
};
function drawIcons(container=document) {
  const palette = { g:'#ffda91', l:'#895f3b', c:'#a6e4d7', a:'#417487' };
  for (const icon of container.querySelectorAll('canvas[data-icon]')) {
    const rows = icons[icon.dataset.icon];
    const colors = icon.closest('.contribution')
      ? { ...palette, c: getComputedStyle(icon).color, a: '#213240' }
      : palette;
    icon.width = rows[0].length;
    icon.height = rows.length;
    const pen = icon.getContext('2d');
    rows.forEach((line,y) => {
      [...line].forEach((key,x) => {
        if (colors[key]) {
          pen.fillStyle = colors[key];
          pen.fillRect(x,y,1,1);
        }
      });
    });
  }
}

function pixelIcon(key) {
  const canvas = element('canvas');
  canvas.dataset.icon = key;
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

function linkButton(label, url, primary=false) {
  const link = document.createElement('a');
  link.className = primary ? 'button primary' : 'button';
  link.href = url;
  link.textContent = label;
  if (/^https:/i.test(url)) {
    link.target = '_blank';
    link.rel = 'noopener';
  }
  return link;
}
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}
const imagePath = path => window.portableImages?.[path] || 'assets/projects/' + path;
function siteLink(id, anchor='') {
  const page = window.portableImages ? '' : id ? 'project.html' : 'index.html';
  const query = new URLSearchParams();
  if (id) query.set('id', id);
  query.set('lang', zh ? 'zh' : 'en');
  return page + '?' + query + anchor;
}

function picture(id, alt) {
  const img = document.createElement('img');
  // Reserve the game artwork's space before loading it, including deep links.
  img.width = id === 'guitar' ? 630 : 1600;
  img.height = id === 'guitar' ? 500 : 900;
  img.fetchPriority = id === 'connection' ? 'high' : 'low';
  img.src = imagePath(id + '.webp');
  img.alt = alt;
  return img;
}

const wide = matchMedia('(min-width: 960px)');
wide.addEventListener('change', () => {
  for (const button of document.querySelectorAll('.board')) {
    button.disabled = !wide.matches;
    button.setAttribute('aria-pressed', 'false');
  }
});

function showProject(gallery) {
  const id = new URLSearchParams(location.search).get('id');
  if (!Object.hasOwn(projects, id)) {
    location.replace(siteLink(null, '#projects'));
    return;
  }
  const project = translatedProject(id);
  const video = 'https://www.youtube.com/watch?v=' + project.video;
  document.title = project.title + ' · ' + (zh ? chinese.name : profile.name);
  document.querySelector('h1').textContent = project.title;
  if (zh && id === 'attic') document.querySelector('h1').className = 'han-title';
  const back = document.querySelector('.back');
  back.href = siteLink(null, '#' + id);
  const home = document.querySelector('.home');
  home.href = siteLink(null, '#home');
  if (zh) {
    back.querySelector('span').textContent = '作品';
    back.setAttribute('aria-label', '返回作品列表');
    home.setAttribute('aria-label', '回到首页');
  }
  // The Chinese covers use two compact action links in a 620-unit layout.
  const [x,y] = {connection:[16,266], attic:[444,273], walk:[424,281], sentia:[27,301]}[id];
  const height = 620 * project.pageHeight / 3200;
  const hotspots = zh ? project.hotspots.map((_, j) =>
    [(x+84*j)*100/620, y*100/height, 76*100/620, 21*100/height]) : project.hotspots;

  project.pages.forEach((caption, i) => {
    const sheet = element('div', '', 'sheet');
    const img = element('img');
    img.width = 3200;
    img.height = project.pageHeight;
    img.alt = project.title + ' — ' + caption;
    // Only this project's boards load. Give its first image priority.
    if (!i) img.fetchPriority = 'high';
    img.src = imagePath(id + '/' + (zh ? 'zh-' : '') + (i + 1) + '.jpg');
    const board = element('button', '', 'board');
    board.type = 'button';
    board.disabled = !wide.matches;
    board.setAttribute('aria-pressed', 'false');
    board.addEventListener('click', () => {
      const enlarge = board.getAttribute('aria-pressed') !== 'true';
      board.setAttribute('aria-pressed', String(enlarge));
      board.scrollIntoView({block:'start'});
    });
    board.append(img);
    sheet.append(board);
    // Preserve links printed on the first page, in percentage coordinates.
    if (!i) hotspots.forEach(([left, top, width, height], j) => {
      const link = linkButton('', j ? project.play : video);
      link.className = 'sheet-link';
      link.setAttribute('aria-label', zh ? (j ? '在 itch.io 上查看' : '观看视频') + ' · ' + project.title : j ? project.title + ' on itch.io' : 'Watch ' + project.title);
      Object.assign(link.style, {left: left+'%', top: top+'%', width: width+'%', height: height+'%'});
      sheet.append(link);
    });
    gallery.append(sheet);
  });
}

function workHeading(work, id) {
  const headline = element('div', '', 'headline');
  const name = element('h3', work.title);
  if (zh && id === 'attic') name.className = 'han-title';
  name.id = id + '-title';
  const month = element('time', work.date.replace('-', '.'));
  month.dateTime = work.date;
  month.title = zh ? '制作时间' : 'Production date';
  headline.append(name, month);
  return headline;
}

function addProject(id, project, index) {
  const article = element('article');
  article.id = id;
  const headline = workHeading(project, id);
  article.setAttribute('aria-labelledby', id + '-title');

  const url = siteLink(id);
  const details = linkButton(zh ? '查看详情' : 'View Details', url, true);
  details.classList.add('details');
  const cover = element('a', '', 'art');
  cover.href = url;
  cover.setAttribute('aria-label', (zh ? '查看详情 · ' : 'View details for ') + project.title);
  cover.append(picture(id, project.title + (zh ? ' 封面' : ' cover')));
  if (id === 'sentia') {
    const logo = element('span', project.title, 'wordmark');
    logo.setAttribute('aria-hidden', 'true');
    cover.append(logo);
  }
  const actions = element('div', '', 'actions');
  const video = 'https://www.youtube.com/watch?v=' + project.video;
  actions.append(details, linkButton(zh ? '观看视频' : 'Watch video', video));
  if (project.play) actions.append(linkButton('itch.io', project.play));

  const number = element('span', String(index + 1).padStart(2, '0'), 'number');
  number.setAttribute('aria-hidden', 'true');
  headline.prepend(number);
  const meta = element('div', '', 'spec');
  meta.append(element('span', project.genre), element('span', project.tools));
  const contribution = element('div', '', 'contribution');
  const role = element('strong', project.role);
  role.prepend(pixelIcon(id));
  contribution.append(role, element('p', project.contribution));
  article.append(cover, headline, meta, element('p', project.idea, 'idea'), contribution, actions);
  document.querySelector('#projects').append(article);
}

function addGame(game) {
  const row = element('div', '', 'other-game');
  row.id = game.id;
  const imageLink = linkButton('', game.url);
  imageLink.className = 'game-art';
  imageLink.append(picture(game.id, game.title));
  const info = element('div');
  const visit = linkButton(game.label + ' ↗', game.url);
  visit.className = 'visit';
  info.append(workHeading(game, game.id), element('p', game.description), visit);
  row.append(imageLink, info);
  document.querySelector('#other-games').append(row);
}

function showLinks(contents, accounts) {
  for (const account of accounts) {
    if (!account.url) continue;
    const link = linkButton('',account.url);
    link.className = 'entry';
    const arrow = element('canvas');
    arrow.dataset.icon = 'external';
    arrow.setAttribute('aria-hidden','true');
    link.append(element('strong', account.name),element('span',account.handle || account.url),arrow);
    contents.append(link);
  }
}
function showContact(contents) {
  const email = 'mailto:' + profile.email;
  const address = element('a',profile.email,'address');
  address.href = email;
  const copied = zh ? '已复制' : 'Copied';
  const copy = element('button',zh ? '复制邮箱' : 'Copy email','button');
  copy.type = 'button';
  copy.setAttribute('aria-live','polite');
  copy.addEventListener('click',async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      copy.textContent = copied;
    } catch {
      const selection = window.getSelection();
      selection.selectAllChildren(address);
      copy.textContent = document.execCommand('copy') ? copied : (zh ? '已选中邮箱' : 'Email selected');
    }
    setTimeout(() => { copy.textContent = zh ? '复制邮箱' : 'Copy email'; }, 2300);
  });
  const actions = element('div','','actions');
  actions.append(linkButton(zh ? '发送邮件' : 'Email me',email,true),copy);
  contents.append(address,actions);
  showLinks(contents, profile.contacts);
  const shore = element('canvas', '', 'shore-end');
  shore.width = 132;
  shore.height = 25;
  shore.dataset.shore = 'end';
  shore.setAttribute('aria-hidden', 'true');
  contents.append(shore);
}

const main = document.querySelector('main');
const initialContent = main.innerHTML;
const initialTitle = document.title;
const description = document.querySelector('meta[name="description"]');
const initialDescription = description?.content;
const preference = 'haoqian.portfolio.language';
function getLanguage() {
  const lang = new URLSearchParams(location.search).get('lang');
  if (lang === 'zh' || lang === 'en') return lang;
  try { return localStorage.getItem(preference); } catch { return 'en'; }
}
let zh = getLanguage() === 'zh';
function translatedProject(id) {
  return zh ? {...projects[id], ...chinese.projects[id]} : projects[id];
}
function render() {
  document.documentElement.lang = zh ? 'zh-CN' : 'en';
  const language = main.querySelector('.language');
  if (zh) {
    language.lang = 'en';
    language.textContent = 'EN';
    language.setAttribute('aria-label', 'Switch to English');
  }
  language.addEventListener('click', switchLanguage);
  const gallery = main.querySelector('.gallery');
  if (gallery) {
    showProject(gallery);
  } else {
    document.title = zh ? chinese.name + ' · 游戏设计与开发' : initialTitle;
    description.content = zh ? '郭浩谦的游戏设计作品集，涵盖解谜游戏、玩法系统和虚拟现实交互。' : initialDescription;
    if (zh) {
      main.querySelector('.home').setAttribute('aria-label','回到顶部');
      main.querySelector('nav').setAttribute('aria-label','作品集导航');
      main.querySelector('.cover').setAttribute('aria-label','个人简介');
      main.querySelector('.cover h1').textContent = chinese.name;
      main.querySelector('.role').textContent = '游戏设计与开发';
      main.querySelector('.cover .button').textContent = '查看作品';
      main.querySelectorAll('nav a').forEach((a,i) => a.textContent = ['关于','链接','联系'][i]);
      main.querySelectorAll('h2').forEach((h,i) => h.textContent = ['精选作品','其他游戏','关于我','个人主页','联系方式'][i]);
    }
    main.querySelector('.role').prepend(pixelIcon('pad'));
    const markers = ['cartridge', 'stick', 'person', 'chain', 'mail'];
    main.querySelectorAll('h2').forEach((h,i) => h.prepend(pixelIcon(markers[i])));
    Object.keys(projects).forEach((id,i) => addProject(id, translatedProject(id), i));
    otherGames.forEach(game => addGame(zh ? {...game, ...chinese.games[game.id]} : game));
    const about = main.querySelector('#about');
    for (const item of (zh ? chinese : profile).bio) {
      const row = element('div', '', 'experience');
      const heading = element('div', '', 'headline');
      heading.append(element('h3', item.title), element('span', item.date, 'period'));
      row.append(heading, element('strong', item.role), element('p', item.detail));
      about.append(row);
    }
    showLinks(main.querySelector('#links'), profile.accounts);
    showContact(main.querySelector('#contact'));
    const intro = main.querySelector('.intro');
    const interests = zh ? /(独立游戏|吉他)/ : /(indie games|guitar)/;
    (zh ? chinese : profile).intro.split(interests).forEach((part,i) => {
      intro.append(i % 2 ? element('strong', part) : part);
    });
    const face = main.querySelector('#face');
    drawPortrait(face);
    if (zh) face.setAttribute('aria-label', '青年男性的像素头像');
    else drawName();
    document.dispatchEvent(new Event('portfolio:render'));
  }
  drawIcons(main);
  headerObserver.disconnect();
  headerObserver.observe(main.querySelector('.rim'));
}
const headerObserver = new IntersectionObserver(([entry]) => {
  main.querySelector('header').classList.toggle('pinned', entry.boundingClientRect.top < 0);
});
function switchLanguage() {
  // Keep the same board or section in view even when paragraphs reflow.
  const targets = 'section:not(#projects), #projects h2, article, .sheet';
  const top = main.querySelector('header').getBoundingClientRect().bottom;
  const atEnd = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  const current = [...main.querySelectorAll(targets)];
  const index = current.findIndex(el => el.getBoundingClientRect().bottom > top);
  const y = current[index]?.getBoundingClientRect().top;
  const expanded = current.map(el => el.querySelector('.board')?.getAttribute('aria-pressed'));
  zh = !zh;
  const lang = zh ? 'zh' : 'en';
  try { localStorage.setItem(preference, lang); } catch { /* Links also carry the locale. */ }
  const url = new URL(location.href);
  url.searchParams.set('lang', lang);
  try { history.replaceState(history.state, '', url); } catch { /* Restricted file origins. */ }
  main.innerHTML = initialContent;
  render();
  const next = [...main.querySelectorAll(targets)];
  expanded.forEach((state,i) => {
    if (state === 'true') next[i].querySelector('.board').setAttribute('aria-pressed', state);
  });
  if (atEnd) window.scrollTo({top:document.documentElement.scrollHeight, behavior:'instant'});
  else if (index >= 0) window.scrollBy({top: next[index].getBoundingClientRect().top - y, behavior:'instant'});
  main.querySelector('.language').focus({preventScroll:true});
}
render();

// Open deep links immediately. Only subsequent navigation scrolls smoothly.
window.addEventListener('pageshow', () => {
  document.documentElement.classList.add('ready');
});
