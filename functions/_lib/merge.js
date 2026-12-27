// Cloudflare Pages Functions 兼容节点合并引擎
// 移植自本地 merge_config.ps1，保持来源、解析规则、去重 key 与 YAML 输出一致

const BASE = 'https://gitlab.com/free9999/ipupdate/-/raw/master/backup/img/1/2';

export const CACHE_TTL_SECONDS = 1800; // 30 分钟

const range = (n) => Array.from({ length: n }, (_, i) => i + 1);

// 国家/地区名 -> ISO 3166-1 alpha-2，用于生成国旗 emoji
// 中国香港、中国澳门、中国台湾均归属中国，统一使用 🇨🇳
const COUNTRY_ISO = new Map([
  ['中国', 'CN'], ['China', 'CN'], ['中国香港', 'CN'], ['Hong Kong', 'CN'],
  ['中国澳门', 'CN'], ['Macao', 'CN'], ['Macau', 'CN'], ['中国台湾', 'CN'], ['Taiwan', 'CN'],
  ['美国', 'US'], ['United States', 'US'], ['USA', 'US'],
  ['日本', 'JP'], ['Japan', 'JP'], ['韩国', 'KR'], ['South Korea', 'KR'], ['朝鲜', 'KP'],
  ['法国', 'FR'], ['France', 'FR'], ['德国', 'DE'], ['Germany', 'DE'], ['英国', 'GB'], ['United Kingdom', 'GB'],
  ['加拿大', 'CA'], ['Canada', 'CA'], ['澳大利亚', 'AU'], ['Australia', 'AU'], ['新西兰', 'NZ'], ['New Zealand', 'NZ'],
  ['新加坡', 'SG'], ['Singapore', 'SG'], ['马来西亚', 'MY'], ['Malaysia', 'MY'], ['泰国', 'TH'], ['Thailand', 'TH'],
  ['越南', 'VN'], ['Vietnam', 'VN'], ['印度尼西亚', 'ID'], ['Indonesia', 'ID'], ['菲律宾', 'PH'], ['Philippines', 'PH'],
  ['印度', 'IN'], ['India', 'IN'], ['巴基斯坦', 'PK'], ['Pakistan', 'PK'], ['孟加拉国', 'BD'], ['Bangladesh', 'BD'],
  ['斯里兰卡', 'LK'], ['Sri Lanka', 'LK'], ['尼泊尔', 'NP'], ['Nepal', 'NP'], ['柬埔寨', 'KH'], ['Cambodia', 'KH'],
  ['老挝', 'LA'], ['Laos', 'LA'], ['缅甸', 'MM'], ['Myanmar', 'MM'], ['蒙古', 'MN'], ['Mongolia', 'MN'],
  ['哈萨克斯坦', 'KZ'], ['Kazakhstan', 'KZ'], ['乌兹别克斯坦', 'UZ'], ['Uzbekistan', 'UZ'],
  ['俄罗斯', 'RU'], ['Russia', 'RU'], ['乌克兰', 'UA'], ['Ukraine', 'UA'], ['白俄罗斯', 'BY'], ['Belarus', 'BY'],
  ['荷兰', 'NL'], ['Netherlands', 'NL'], ['比利时', 'BE'], ['Belgium', 'BE'], ['卢森堡', 'LU'], ['Luxembourg', 'LU'],
  ['瑞士', 'CH'], ['Switzerland', 'CH'], ['奥地利', 'AT'], ['Austria', 'AT'], ['意大利', 'IT'], ['Italy', 'IT'],
  ['西班牙', 'ES'], ['Spain', 'ES'], ['葡萄牙', 'PT'], ['Portugal', 'PT'], ['爱尔兰', 'IE'], ['Ireland', 'IE'],
  ['瑞典', 'SE'], ['Sweden', 'SE'], ['挪威', 'NO'], ['Norway', 'NO'], ['芬兰', 'FI'], ['Finland', 'FI'],
  ['丹麦', 'DK'], ['Denmark', 'DK'], ['冰岛', 'IS'], ['Iceland', 'IS'], ['波兰', 'PL'], ['Poland', 'PL'],
  ['捷克', 'CZ'], ['Czech Republic', 'CZ'], ['斯洛伐克', 'SK'], ['Slovakia', 'SK'], ['匈牙利', 'HU'], ['Hungary', 'HU'],
  ['罗马尼亚', 'RO'], ['Romania', 'RO'], ['保加利亚', 'BG'], ['Bulgaria', 'BG'], ['希腊', 'GR'], ['Greece', 'GR'],
  ['克罗地亚', 'HR'], ['Croatia', 'HR'], ['斯洛文尼亚', 'SI'], ['Slovenia', 'SI'], ['塞尔维亚', 'RS'], ['Serbia', 'RS'],
  ['爱沙尼亚', 'EE'], ['Estonia', 'EE'], ['拉脱维亚', 'LV'], ['Latvia', 'LV'], ['立陶宛', 'LT'], ['Lithuania', 'LT'],
  ['马耳他', 'MT'], ['Malta', 'MT'], ['塞浦路斯', 'CY'], ['Cyprus', 'CY'], ['土耳其', 'TR'], ['Turkey', 'TR'],
  ['以色列', 'IL'], ['Israel', 'IL'], ['阿联酋', 'AE'], ['United Arab Emirates', 'AE'], ['沙特阿拉伯', 'SA'], ['Saudi Arabia', 'SA'],
  ['卡塔尔', 'QA'], ['Qatar', 'QA'], ['科威特', 'KW'], ['Kuwait', 'KW'], ['巴林', 'BH'], ['Bahrain', 'BH'],
  ['阿曼', 'OM'], ['Oman', 'OM'], ['约旦', 'JO'], ['Jordan', 'JO'], ['黎巴嫩', 'LB'], ['Lebanon', 'LB'],
  ['伊朗', 'IR'], ['Iran', 'IR'], ['伊拉克', 'IQ'], ['Iraq', 'IQ'], ['格鲁吉亚', 'GE'], ['Georgia', 'GE'],
  ['亚美尼亚', 'AM'], ['Armenia', 'AM'], ['阿塞拜疆', 'AZ'], ['Azerbaijan', 'AZ'],
  ['巴西', 'BR'], ['Brazil', 'BR'], ['墨西哥', 'MX'], ['Mexico', 'MX'], ['阿根廷', 'AR'], ['Argentina', 'AR'],
  ['智利', 'CL'], ['Chile', 'CL'], ['哥伦比亚', 'CO'], ['Colombia', 'CO'], ['秘鲁', 'PE'], ['Peru', 'PE'],
  ['厄瓜多尔', 'EC'], ['Ecuador', 'EC'], ['乌拉圭', 'UY'], ['Uruguay', 'UY'], ['巴拉圭', 'PY'], ['Paraguay', 'PY'],
  ['玻利维亚', 'BO'], ['Bolivia', 'BO'], ['委内瑞拉', 'VE'], ['Venezuela', 'VE'], ['巴拿马', 'PA'], ['Panama', 'PA'],
  ['哥斯达黎加', 'CR'], ['Costa Rica', 'CR'], ['危地马拉', 'GT'], ['Guatemala', 'GT'], ['多米尼加', 'DO'], ['Dominican Republic', 'DO'],
  ['波多黎各', 'PR'], ['Puerto Rico', 'PR'], ['牙买加', 'JM'], ['Jamaica', 'JM'], ['古巴', 'CU'], ['Cuba', 'CU'],
  ['南非', 'ZA'], ['South Africa', 'ZA'], ['埃及', 'EG'], ['Egypt', 'EG'], ['摩洛哥', 'MA'], ['Morocco', 'MA'],
  ['阿尔及利亚', 'DZ'], ['Algeria', 'DZ'], ['突尼斯', 'TN'], ['Tunisia', 'TN'], ['尼日利亚', 'NG'], ['Nigeria', 'NG'],
  ['肯尼亚', 'KE'], ['Kenya', 'KE'], ['坦桑尼亚', 'TZ'], ['Tanzania', 'TZ'], ['乌干达', 'UG'], ['Uganda', 'UG'],
  ['加纳', 'GH'], ['Ghana', 'GH'], ['埃塞俄比亚', 'ET'], ['Ethiopia', 'ET'], ['毛里求斯', 'MU'], ['Mauritius', 'MU'],
  ['塞舌尔', 'SC'], ['Seychelles', 'SC'], ['斐济', 'FJ'], ['Fiji', 'FJ'], ['巴布亚新几内亚', 'PG'], ['Papua New Guinea', 'PG'],
  ['关岛', 'GU'], ['Guam', 'GU'], ['阿尔巴尼亚', 'AL'], ['Albania', 'AL'], ['北马其顿', 'MK'], ['North Macedonia', 'MK'],
  ['波黑', 'BA'], ['Bosnia and Herzegovina', 'BA'], ['摩尔多瓦', 'MD'], ['Moldova', 'MD'], ['卢旺达', 'RW'], ['Rwanda', 'RW'],
]);

function getCountryFlag(geo) {
  const country = String(geo || '').split('-')[0].trim();
  const iso = COUNTRY_ISO.get(country);
  if (!iso) return '';
  return String.fromCodePoint(...[...iso].map((c) => 0x1F1E6 + c.charCodeAt(0) - 65));
}

// 顺序与 PowerShell 脚本一致，决定节点命名优先级
export const SOURCES = [
  ...range(2).map((i) => ({ id: `clash.meta2.${i}`, group: 'Clash Meta', kind: 'clash', url: `${BASE}/ipp/clash.meta2/${i}/config.yaml` })),
  ...range(4).map((i) => ({ id: `quick.${i}`, group: 'Clash Quick', kind: 'clash', url: `${BASE}/ip/quick/${i}/config.yaml` })),
  ...range(2).map((i) => ({ id: `mieru.${i}`, group: 'Mieru', kind: 'mieru', url: `${BASE}/ipp/mieru/${i}/config.json` })),
  ...range(4).map((i) => ({ id: `hysteria.${i}`, group: 'Hysteria 1', kind: 'hysteria', url: `${BASE}/ipp/hysteria/${i}/config.json` })),
  ...range(4).map((i) => ({ id: `hysteria2.${i}`, group: 'Hysteria 2', kind: 'hysteria2', url: `${BASE}/ipp/hysteria2/${i}/config.json` })),
  ...range(4).map((i) => ({ id: `xray.${i}`, group: 'Xray', kind: 'xray', url: `${BASE}/ip/xray/${i}/config.json` })),
  ...range(2).map((i) => ({ id: `shadowquic.${i}`, group: 'ShadowQUIC', kind: 'shadowquic', url: `${BASE}/ip/shadowquic/${i}/client.yaml` })),
  ...range(2).map((i) => ({ id: `singbox.${i}`, group: 'sing-box', kind: 'singbox', url: `${BASE}/ip/singbox/${i}/config.json` })),
];

function trimQuotes(s) {
  return String(s ?? '').trim().replace(/^["']+|["']+$/g, '');
}

function isObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function arr(v) {
  if (v === undefined || v === null) return [];
  return Array.isArray(v) ? v : [v];
}

function boolLower(v) {
  if (v === undefined || v === null) return null;
  return String(v).toLowerCase();
}

// ---------- YAML 文本段解析（Clash / ShadowQUIC） ----------
function parseClashProxies(text) {
  const lines = String(text).replace(/\0/g, '').split(/\r?\n/);
  let section = '';
  let block = null;
  let srvName = null;
  const out = [];

  const flush = () => {
    if (block && block.length > 0) {
      let type = '';
      let port = '';
      for (const ln of block) {
        const tm = ln.match(/^\s+type:\s*(\S+)/);
        if (tm) type = tm[1];
        const pm = ln.match(/^\s+port:\s*(\d+)/);
        if (pm) port = pm[1];
      }
      out.push({ type, port, server: srvName, lines: block });
    }
    block = null;
    srvName = null;
  };

  for (const raw of lines) {
    const line = raw.replace(/[\u00A0\u3000]/g, ' ');
    if (/^proxies\s*:\s*$/.test(line)) { flush(); section = 'proxies'; continue; }
    if (/^[a-zA-Z_-][\w-]*\s*:/.test(line)) { flush(); section = 'other'; continue; }
    if (section !== 'proxies') continue;
    if (line.trim() === '' || /^\s*#/.test(line)) continue;

    if (/^\s{1,4}-\s*name\s*:/.test(line)) {
      flush();
      block = ["  - name: '__PENDING__'"];
      continue;
    }
    if (/^\s{1,4}-\s*\{/.test(line)) { flush(); continue; }

    if (block) {
      if (!srvName) {
        const sm = line.match(/^\s*server\s*:\s*(.+)$/);
        if (sm) srvName = trimQuotes(sm[1]);
      }
      const indent = (line.match(/^(\s*)/)?.[1] || '').length;
      const attr = line.trimStart();
      block.push(indent <= 4 ? `    ${attr}` : line);
    }
  }
  flush();
  return out;
}

function parseShadowQuic(text) {
  const lines = String(text).replace(/\0/g, '').split(/\r?\n/);
  let inOutbound = false;
  const f = { addr: '', username: '', password: '', sni: '', alpn: [], mtu: '', cc: '' };

  for (const raw of lines) {
    const line = raw.replace(/[\u00A0\u3000]/g, ' ');
    if (/^outbound\s*:\s*$/.test(line)) { inOutbound = true; continue; }
    if (/^[a-zA-Z_-][\w-]*\s*:/.test(line)) { inOutbound = false; continue; }
    if (!inOutbound) continue;

    let m;
    if ((m = line.match(/^\s+addr\s*:\s*"?([^"\s]+)"?/))) f.addr = m[1];
    if ((m = line.match(/^\s+username\s*:\s*"?([^"\s]+)"?/))) f.username = m[1];
    if ((m = line.match(/^\s+password\s*:\s*"?([^"\s]+)"?/))) f.password = m[1];
    if ((m = line.match(/^\s+server-name\s*:\s*"?([^"\s]+)"?/))) f.sni = m[1];
    if ((m = line.match(/^\s+initial-mtu\s*:\s*(\d+)/))) f.mtu = m[1];
    if ((m = line.match(/^\s+congestion-control\s*:\s*(\S+)/))) f.cc = m[1];
    if ((m = line.match(/^\s+alpn\s*:\s*\[(.+)\]/))) {
      f.alpn = m[1].split(',').map((x) => trimQuotes(x.trim())).filter(Boolean);
    }
  }
  return f;
}

function splitHostPort(addr) {
  const s = String(addr || '').trim();
  let m = s.match(/^\[(.+)\]:(\d+)$/);
  if (m) return [m[1], m[2]];
  m = s.match(/^(.+):(\d+)$/);
  if (m) return [m[1], m[2]];
  return [null, null];
}

// ---------- 来源解析，输出统一条目 { key, nameBase, geoKey, lines, group } ----------
function parseSource(source, text) {
  const items = [];

  switch (source.kind) {
    case 'clash': {
      for (const p of parseClashProxies(text)) {
        if (!p.type || !p.server) continue;
        items.push({
          key: `${p.type}|${p.server}|${p.port}`,
          nameBase: p.server || 'clash_node',
          geoKey: p.server || null,
          lines: p.lines.slice(1), // 去掉占位 name 行，统一在 buildYaml 中生成
        });
      }
      break;
    }

    case 'mieru': {
      const data = JSON.parse(text);
      for (const prof of arr(data.profiles)) {
        if (!isObject(prof)) continue;
        const uName = prof.user?.name;
        const uPass = prof.user?.password;
        for (const srv of arr(prof.servers)) {
          const host = srv?.ipAddress || srv?.domainName;
          if (!host) continue;
          for (const pb of arr(srv.portBindings)) {
            const port = pb?.port;
            if (!port) continue;
            const trans = pb?.protocol ? String(pb.protocol) : 'TCP';
            items.push({
              key: `mieru|${host}|${port}`,
              nameBase: host,
              geoKey: host,
              lines: [
                "    type: mieru",
                `    server: ${host}`,
                `    port: ${port}`,
                `    transport: ${trans}`,
                `    username: '${uName}'`,
                `    password: '${uPass}'`,
                "    multiplexing: MULTIPLEXING_LOW",
              ],
            });
          }
        }
      }
      break;
    }

    case 'hysteria': {
      const d = JSON.parse(text);
      const [host, port] = splitHostPort(d.server);
      if (!host || !port) break;
      const lines = ["    type: hysteria", `    server: ${host}`, `    port: ${port}`];
      if (d.auth_str) lines.push(`    auth-str: ${d.auth_str}`);
      if (d.server_name) lines.push(`    sni: ${d.server_name}`);
      const ins = boolLower(d.insecure);
      if (ins !== null) lines.push(`    skip-cert-verify: ${ins}`);
      if (d.alpn) {
        lines.push("    alpn:");
        for (const a of arr(d.alpn)) lines.push(`      - ${a}`);
      }
      if (d.protocol) lines.push(`    protocol: ${d.protocol}`);
      if (d.up_mbps) lines.push(`    up: "${d.up_mbps} Mbps"`);
      if (d.down_mbps) lines.push(`    down: "${d.down_mbps} Mbps"`);
      items.push({ key: `hysteria|${host}|${port}`, nameBase: host, geoKey: host, lines });
      break;
    }

    case 'hysteria2': {
      const d = JSON.parse(text);
      const [host, port] = splitHostPort(d.server);
      if (!host || !port) break;
      const lines = ["    type: hysteria2", `    server: ${host}`, `    port: ${port}`];
      if (d.auth) lines.push(`    password: ${d.auth}`);
      if (d.tls?.sni) lines.push(`    sni: ${d.tls.sni}`);
      const ins = boolLower(d.tls?.insecure);
      if (ins !== null) lines.push(`    skip-cert-verify: ${ins}`);
      if (d.bandwidth?.up) lines.push(`    up: "${d.bandwidth.up}"`);
      if (d.bandwidth?.down) lines.push(`    down: "${d.bandwidth.down}"`);
      items.push({ key: `hysteria2|${host}|${port}`, nameBase: host, geoKey: host, lines });
      break;
    }

    case 'xray': {
      const d = JSON.parse(text);
      for (const ob of arr(d.outbounds)) {
        if (ob?.protocol !== 'vless' || !arr(ob.settings?.vnext).length) continue;
        const stream = ob.streamSettings;
        if (!stream) continue;
        for (const vnext of arr(ob.settings.vnext)) {
          const server = vnext?.address;
          const port = vnext?.port;
          if (!server || !port) continue;
          const uuid = arr(vnext.users)[0]?.id;
          const net = stream.network;
          const sec = stream.security;
          const rs = stream.realitySettings;
          const xh = stream.xhttpSettings;
          const lines = ["    type: vless", `    server: ${server}`, `    port: ${port}`];
          if (uuid) lines.push(`    uuid: '${uuid}'`);
          lines.push("    encryption: none");
          if (net) lines.push(`    network: ${net}`);
          if (sec === 'reality' || sec === 'tls') lines.push("    tls: true");
          if (rs?.serverName) lines.push(`    servername: ${rs.serverName}`);
          if (rs?.publicKey) {
            lines.push("    reality-opts:");
            lines.push(`      public-key: ${rs.publicKey}`);
            if (rs.shortId) lines.push(`      short-id: ${rs.shortId}`);
          }
          if (xh?.path) {
            lines.push("    transport:");
            lines.push("      xhttp:");
            lines.push(`        path: ${xh.path}`);
            if (xh.mode) lines.push(`        mode: ${xh.mode}`);
          }
          lines.push("    client-fingerprint: chrome");
          lines.push("    udp: true");
          items.push({ key: `vless|${server}|${port}`, nameBase: server, geoKey: server, lines });
        }
      }
      break;
    }

    case 'shadowquic': {
      const f = parseShadowQuic(text);
      const [host, port] = splitHostPort(f.addr);
      if (!host || !port) break;
      const lines = ["    type: shadowquic", `    server: ${host}`, `    port: ${port}`];
      if (f.username) lines.push(`    username: '${f.username}'`);
      if (f.password) lines.push(`    password: '${f.password}'`);
      if (f.sni) lines.push(`    sni: ${f.sni}`);
      if (f.alpn.length) {
        lines.push("    alpn:");
        for (const a of f.alpn) lines.push(`      - ${a}`);
      }
      if (f.mtu) lines.push(`    initial-mtu: ${f.mtu}`);
      if (f.cc) lines.push(`    congestion-control: ${f.cc}`);
      lines.push("    skip-cert-verify: true");
      lines.push("    udp: true");
      items.push({ key: `shadowquic|${host}|${port}`, nameBase: host, geoKey: host, lines });
      break;
    }

    case 'singbox': {
      const d = JSON.parse(text);
      for (const ob of arr(d.outbounds)) {
        const obType = ob?.type;
        if (!obType || obType === 'direct' || obType === 'block' || obType === 'dns') continue;
        const host = ob.server;
        const port = ob.server_port;
        if (!host || !port) continue;
        const lines = ["    type: " + obType, `    server: ${host}`, `    port: ${port}`];

        switch (obType) {
          case 'hysteria': {
            if (ob.auth_str) lines.push(`    auth-str: ${ob.auth_str}`);
            if (ob.up_mbps) lines.push(`    up: "${ob.up_mbps} Mbps"`);
            if (ob.down_mbps) lines.push(`    down: "${ob.down_mbps} Mbps"`);
            if (ob.tls) {
              if (ob.tls.server_name) lines.push(`    sni: ${ob.tls.server_name}`);
              const ins = boolLower(ob.tls.insecure);
              if (ins !== null) lines.push(`    skip-cert-verify: ${ins}`);
              if (ob.tls.alpn) {
                lines.push("    alpn:");
                for (const a of arr(ob.tls.alpn)) lines.push(`      - ${a}`);
              }
            }
            break;
          }
          case 'hysteria2': {
            if (ob.password) lines.push(`    password: ${ob.password}`);
            if (ob.up_mbps) lines.push(`    up: "${ob.up_mbps} Mbps"`);
            if (ob.down_mbps) lines.push(`    down: "${ob.down_mbps} Mbps"`);
            if (ob.tls) {
              if (ob.tls.server_name) lines.push(`    sni: ${ob.tls.server_name}`);
              const ins = boolLower(ob.tls.insecure);
              if (ins !== null) lines.push(`    skip-cert-verify: ${ins}`);
            }
            break;
          }
          case 'vless': {
            if (ob.uuid) lines.push(`    uuid: '${ob.uuid}'`);
            lines.push("    encryption: none");
            if (ob.flow) lines.push(`    flow: ${ob.flow}`);
            if (ob.tls) {
              lines.push("    tls: true");
              if (ob.tls.server_name) lines.push(`    servername: ${ob.tls.server_name}`);
              const ins = boolLower(ob.tls.insecure);
              if (ins !== null) lines.push(`    skip-cert-verify: ${ins}`);
              if (ob.tls.reality?.public_key) {
                lines.push("    reality-opts:");
                lines.push(`      public-key: ${ob.tls.reality.public_key}`);
                if (ob.tls.reality.short_id) lines.push(`      short-id: ${ob.tls.reality.short_id}`);
              }
            }
            if (ob.transport?.type === 'ws') {
              lines.push("    network: ws", "    ws-opts:", `      path: ${ob.transport.path}`);
              if (ob.transport.headers?.Host) lines.push("      headers:", `        Host: ${ob.transport.headers.Host}`);
            } else if (ob.transport?.type === 'grpc') {
              lines.push("    network: grpc", "    grpc-opts:", `      grpc-service-name: ${ob.transport.service_name}`);
            }
            lines.push("    client-fingerprint: chrome", "    udp: true");
            break;
          }
          case 'vmess': {
            if (ob.uuid) lines.push(`    uuid: '${ob.uuid}'`);
            lines.push(`    alterId: ${ob.alter_id ?? 0}`, "    cipher: auto");
            if (ob.tls) {
              lines.push("    tls: true");
              if (ob.tls.server_name) lines.push(`    servername: ${ob.tls.server_name}`);
              const ins = boolLower(ob.tls.insecure);
              if (ins !== null) lines.push(`    skip-cert-verify: ${ins}`);
            }
            if (ob.transport?.type === 'ws') {
              lines.push("    network: ws", "    ws-opts:", `      path: ${ob.transport.path}`);
              if (ob.transport.headers?.Host) lines.push("      headers:", `        Host: ${ob.transport.headers.Host}`);
            }
            lines.push("    udp: true");
            break;
          }
          case 'trojan': {
            if (ob.password) lines.push(`    password: ${ob.password}`);
            if (ob.tls?.server_name) lines.push(`    sni: ${ob.tls.server_name}`);
            const ins = boolLower(ob.tls?.insecure);
            if (ins !== null) lines.push(`    skip-cert-verify: ${ins}`);
            lines.push("    udp: true");
            break;
          }
          case 'shadowsocks': {
            if (ob.method) lines.push(`    cipher: ${ob.method}`);
            if (ob.password) lines.push(`    password: ${ob.password}`);
            lines.push("    udp: true");
            break;
          }
          default:
            continue; // 不支持的类型直接跳过，不留半截条目
        }

        items.push({ key: `${obType}|${host}|${port}`, nameBase: host, geoKey: host, lines });
      }
      break;
    }
  }

  return items;
}

// ---------- 归属地查询：KV/内存缓存 + ip-api HTTP 批量 + ipwho.is HTTPS 兜底 ----------
const GEO_CACHE_PREFIX = 'geo:v1:';
const GEO_CACHE_TTL = 7 * 24 * 3600; // 7 天
const memGeo = new Map(); // isolate 内兜底缓存

async function mapWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let idx = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const i = idx++;
      results[i] = await worker(items[i], i);
    }
  });
  await Promise.all(runners);
  return results;
}

function formatGeo(r) {
  if (r?.status !== 'success') return '';
  let loc = r.country || '';
  if (r.city) loc = `${loc}-${r.city}`;
  else if (r.regionName) loc = `${loc}-${r.regionName}`;
  return loc || '';
}

function formatGeoWhoIs(r) {
  if (!r || r.success === false || r.error) return '';
  let loc = r.country || '';
  if (r.city) loc = `${loc}-${r.city}`;
  else if (r.region) loc = `${loc}-${r.region}`;
  return loc || '';
}

async function readGeoCache(env, keys) {
  const map = new Map();
  if (env && env.SUB_CACHE && keys.length) {
    try {
      const res = await env.SUB_CACHE.get(
        keys.slice(0, 100).map((k) => GEO_CACHE_PREFIX + k),
        'text'
      );
      if (res) {
        const iter = res instanceof Map ? res.entries() : Object.entries(res);
        for (const [k, v] of iter) {
          if (typeof v === 'string' && v) map.set(k.slice(GEO_CACHE_PREFIX.length), v);
        }
      }
    } catch (_) {}
  }
  for (const k of keys) {
    if (!map.has(k) && memGeo.has(k)) map.set(k, memGeo.get(k));
  }
  return map;
}

export function saveGeoCache(env, ctx, entries) {
  if (!entries || !entries.length) return;
  const slice = entries.slice(0, 25);
  for (const [k, v] of slice) memGeo.set(k, v);
  if (!env || !env.SUB_CACHE) return;
  const p = Promise.all(
    slice.map(([k, v]) =>
      env.SUB_CACHE.put(GEO_CACHE_PREFIX + k, v, { expirationTtl: GEO_CACHE_TTL }).catch(() => {})
    )
  );
  if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(p);
  else p.catch(() => {});
}

async function lookupGeo(keys, env = {}, fetchImpl = fetch) {
  const unique = [...new Set(keys.filter(Boolean))];
  const map = await readGeoCache(env, unique);
  const toCache = [];
  if (!unique.length || env.GEO_ENABLED === 'false') return { map, toCache };

  // 1) ip-api.com 免费版仅支持 HTTP（HTTPS 返回 403 SSL unavailable），1 次请求可查 10 个 IP
  if (env.GEO_SOURCE !== 'ipwho') {
    const batchEndpoint = env.GEO_ENDPOINT || 'http://ip-api.com/batch?lang=zh-CN&fields=status,country,regionName,city,query';
    const missingBatch = unique.filter((k) => !map.has(k));
    const chunks = [];
    for (let i = 0; i < missingBatch.length; i += 10) chunks.push(missingBatch.slice(i, i + 10));

    for (const chunk of chunks) {
      for (let attempt = 0; attempt < 2; attempt++) {
        const ac = new AbortController();
        const timer = setTimeout(() => ac.abort(), 8000);
        try {
          const resp = await fetchImpl(batchEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(chunk),
            signal: ac.signal,
          });
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
          const rows = await resp.json();
          if (!Array.isArray(rows)) throw new Error('bad batch response');
          for (const r of rows) {
            const loc = formatGeo(r);
            const key = String(r.query);
            if (loc && unique.includes(key)) {
              if (!map.has(key)) toCache.push([key, loc]);
              map.set(key, loc);
            }
          }
          break;
        } catch (_) {
          if (attempt === 0) await new Promise((r) => setTimeout(r, 400));
        } finally {
          clearTimeout(timer);
        }
      }
    }
  }

  // 2) HTTPS 兜底：ipwho.is 免费版支持 HTTPS 与中文（繁体城市名），对仍缺失的 IP 补查
  // 限制 18 个，确保 24 个源 + 3 次批量 + 18 次单查 < 50 子请求（Workers 免费版上限）
  const missing = unique.filter((k) => !map.has(k)).slice(0, 18);
  if (missing.length) {
    await mapWithConcurrency(missing, 4, async (key) => {
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), 6000);
      try {
        const url = `https://ipwho.is/${encodeURIComponent(key)}?lang=zh-CN`;
        const resp = await fetchImpl(url, { signal: ac.signal });
        if (!resp.ok) return;
        const loc = formatGeoWhoIs(await resp.json());
        if (loc) {
          toCache.push([key, loc]);
          map.set(key, loc);
        }
      } catch (_) {
      } finally {
        clearTimeout(timer);
      }
    });
  }
  return { map, toCache };
}

async function fetchSource(source, fetchImpl) {
  const t0 = Date.now();
  for (let attempt = 0; attempt < 2; attempt++) {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 12000);
    try {
      const resp = await fetchImpl(source.url, { signal: ac.signal });
      if (resp.status === 429 || resp.status >= 500) throw new Error(`HTTP ${resp.status}`);
      if (!resp.ok) return { source, ok: false, text: null, ms: Date.now() - t0, bytes: 0, error: `HTTP ${resp.status}` };
      const text = await resp.text();
      return { source, ok: true, text, ms: Date.now() - t0, bytes: text.length, error: null };
    } catch (e) {
      if (attempt === 0) await new Promise((r) => setTimeout(r, 900));
      else return { source, ok: false, text: null, ms: Date.now() - t0, bytes: 0, error: e?.message || 'fetch failed' };
    } finally {
      clearTimeout(timer);
    }
  }
}

function buildYaml(entries, names, geoMap, proxyLines) {
  const out = [
    'secret: https://github.com/Alvin9999-newpac/fanqiang',
    'mixed-port: 7890',
    'allow-lan: false',
    'log-level: info',
    'dns:',
    '  enabled: true',
    '  nameserver:',
    '    - 119.29.29.29',
    '    - 223.5.5.5',
    '  fallback-filter:',
    '    geoip: false',
    '    ipcidr:',
    '      - 240.0.0.0/4',
    '      - 0.0.0.0/32',
    'proxies:',
  ];

  entries.forEach((entry, idx) => {
    out.push(`  - name: '${names[idx]}'`);
    for (const ln of proxyLines[idx]) out.push(ln);
  });

  out.push(
    'proxy-groups:',
    '  - name: 🚀 节点选择',
    '    type: select',
    '    proxies:',
    '      - ♻️ 自动选择',
    '      - DIRECT'
  );
  for (const n of names) out.push(`      - '${n}'`);
  out.push(
    '  - name: ♻️ 自动选择',
    '    type: url-test',
    "    url: 'https://www.gstatic.com/generate_204'",
    '    interval: 300',
    '    proxies:'
  );
  for (const n of names) out.push(`      - '${n}'`);
  out.push('rules:', '  - MATCH,🚀 节点选择');

  return out.join('\n') + '\n';
}

// ---------- 主入口：抓取全部来源 -> 去重 -> 归属地 -> 统计 -> 生成 YAML ----------
export async function fetchAndMerge({ env = {}, fetchImpl = fetch } = {}) {
  // 限制并发，避免 GitLab raw 触发 429
  const fetched = await mapWithConcurrency(SOURCES, 4, (s) => fetchSource(s, fetchImpl));

  const seenKeys = new Set();
  const usedNames = new Set();
  const entries = [];
  const proxyLines = [];
  const geoTargets = [];
  const sourceResults = [];

  for (const res of fetched) {
    let count = 0;
    if (res.ok) {
      try {
        const items = parseSource(res.source, res.text);
        for (const item of items) {
          if (!item.key || seenKeys.has(item.key)) continue;
          seenKeys.add(item.key);
          entries.push(item);
          proxyLines.push(item.lines);
          geoTargets.push(item.geoKey);
          count++;
        }
      } catch (e) {
        res.ok = false;
        res.error = `parse error: ${e?.message || e}`;
      }
    }
    sourceResults.push({
      id: res.source.id,
      group: res.source.group,
      url: res.source.url,
      ok: res.ok,
      ms: res.ms,
      bytes: res.bytes,
      count,
      error: res.error,
    });
  }

  const { map: geoMap, toCache: geoToCache } = await lookupGeo(geoTargets, env, fetchImpl);

  const names = [];
  for (const entry of entries) {
    let base = entry.nameBase || 'node';
    const geo = geoMap.get(entry.geoKey);
    if (geo) base = `${getCountryFlag(geo)}[${geo}] ${base}`;
    let name = base;
    let i = 1;
    while (usedNames.has(name)) { name = `${base}_${i}`; i++; }
    usedNames.add(name);
    names.push(name);
  }

  const yaml = buildYaml(entries, names, geoMap, proxyLines);

  // 统计（不暴露任何账号密码 / uuid）
  const byType = {};
  const byRegion = {};
  const byCountry = {};
  const byGroup = {};
  entries.forEach((entry, i) => {
    const line = proxyLines[i].find((l) => /^\s+type:\s*\S+/.test(l));
    const type = line ? line.trim().split(/\s+/)[1] : 'unknown';
    byType[type] = (byType[type] || 0) + 1;
    const geo = geoMap.get(entry.geoKey);
    if (geo) {
      byRegion[geo] = (byRegion[geo] || 0) + 1;
      const country = geo.split('-')[0];
      byCountry[country] = (byCountry[country] || 0) + 1;
    }
  });

  const sortDesc = (obj) => Object.fromEntries(Object.entries(obj).sort((a, b) => b[1] - a[1]));
  for (const s of sourceResults) {
    if (!byGroup[s.group]) byGroup[s.group] = { ok: 0, failed: 0, nodes: 0 };
    if (s.ok) byGroup[s.group].ok++; else byGroup[s.group].failed++;
    byGroup[s.group].nodes += s.count;
  }

  const stats = {
    total: entries.length,
    byType: sortDesc(byType),
    byRegion: sortDesc(byRegion),
    byCountry: sortDesc(byCountry),
    byGroup,
    sources: sourceResults,
    okSources: sourceResults.filter((s) => s.ok).length,
    failedSources: sourceResults.filter((s) => !s.ok).length,
    geoAvailable: geoMap.size > 0,
    generatedAt: new Date().toISOString(),
  };

  return { yaml, stats, geoToCache };
}
