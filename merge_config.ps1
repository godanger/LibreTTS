$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$proxies    = New-Object System.Collections.Generic.List[string]
$proxyNames = New-Object System.Collections.Generic.List[string]
$seenKeys   = New-Object System.Collections.Generic.HashSet[string]   # 去重 key
$geoCache   = @{}                                                     # 归属地缓存

# ---------- 归属地查询（带缓存，失败返回 $null） ----------
function Get-IPLocation([string]$ip) {
    if ([string]::IsNullOrWhiteSpace($ip)) { return $null }
    # 去掉 IPv6 方括号
    $cleanIp = $ip.Trim('[', ']')
    if ($geoCache.ContainsKey($cleanIp)) { return $geoCache[$cleanIp] }

    $result = $null
    try {
        $resp = Invoke-RestMethod -Uri "http://ip-api.com/json/$cleanIp`?lang=zh-CN&fields=status,country,regionName,city" -TimeoutSec 5 -UseBasicParsing
        if ($resp.status -eq 'success') {
            $loc = "$($resp.country)"
            if ($resp.city)            { $loc = "$($resp.country)-$($resp.city)" }
            elseif ($resp.regionName)  { $loc = "$($resp.country)-$($resp.regionName)" }
            $result = $loc
        }
    } catch { }

    $geoCache[$cleanIp] = $result
    return $result
}

# ---------- 国家/地区国旗（归属中国港澳台统一使用 🇨🇳） ----------
$countryIsoMap = @{
    '中国'='CN'; 'China'='CN'; '中国香港'='CN'; 'Hong Kong'='CN'; '中国澳门'='CN'; 'Macao'='CN'; 'Macau'='CN'; '中国台湾'='CN'; 'Taiwan'='CN'
    '美国'='US'; 'United States'='US'; 'USA'='US'
    '日本'='JP'; 'Japan'='JP'; '韩国'='KR'; 'South Korea'='KR'; '朝鲜'='KP'; 'North Korea'='KP'
    '法国'='FR'; 'France'='FR'; '德国'='DE'; 'Germany'='DE'; '英国'='GB'; 'United Kingdom'='GB'
    '加拿大'='CA'; 'Canada'='CA'; '澳大利亚'='AU'; 'Australia'='AU'; '新西兰'='NZ'; 'New Zealand'='NZ'
    '新加坡'='SG'; 'Singapore'='SG'; '马来西亚'='MY'; 'Malaysia'='MY'; '泰国'='TH'; 'Thailand'='TH'
    '越南'='VN'; 'Vietnam'='VN'; '印度尼西亚'='ID'; 'Indonesia'='ID'; '菲律宾'='PH'; 'Philippines'='PH'
    '印度'='IN'; 'India'='IN'; '巴基斯坦'='PK'; 'Pakistan'='PK'; '孟加拉国'='BD'; 'Bangladesh'='BD'
    '斯里兰卡'='LK'; 'Sri Lanka'='LK'; '尼泊尔'='NP'; 'Nepal'='NP'; '柬埔寨'='KH'; 'Cambodia'='KH'
    '老挝'='LA'; 'Laos'='LA'; '缅甸'='MM'; 'Myanmar'='MM'; '蒙古'='MN'; 'Mongolia'='MN'
    '哈萨克斯坦'='KZ'; 'Kazakhstan'='KZ'; '乌兹别克斯坦'='UZ'; 'Uzbekistan'='UZ'
    '俄罗斯'='RU'; 'Russia'='RU'; '乌克兰'='UA'; 'Ukraine'='UA'; '白俄罗斯'='BY'; 'Belarus'='BY'
    '荷兰'='NL'; 'Netherlands'='NL'; '比利时'='BE'; 'Belgium'='BE'; '卢森堡'='LU'; 'Luxembourg'='LU'
    '瑞士'='CH'; 'Switzerland'='CH'; '奥地利'='AT'; 'Austria'='AT'; '意大利'='IT'; 'Italy'='IT'
    '西班牙'='ES'; 'Spain'='ES'; '葡萄牙'='PT'; 'Portugal'='PT'; '爱尔兰'='IE'; 'Ireland'='IE'
    '瑞典'='SE'; 'Sweden'='SE'; '挪威'='NO'; 'Norway'='NO'; '芬兰'='FI'; 'Finland'='FI'
    '丹麦'='DK'; 'Denmark'='DK'; '冰岛'='IS'; 'Iceland'='IS'; '波兰'='PL'; 'Poland'='PL'
    '捷克'='CZ'; 'Czech Republic'='CZ'; '斯洛伐克'='SK'; 'Slovakia'='SK'; '匈牙利'='HU'; 'Hungary'='HU'
    '罗马尼亚'='RO'; 'Romania'='RO'; '保加利亚'='BG'; 'Bulgaria'='BG'; '希腊'='GR'; 'Greece'='GR'
    '克罗地亚'='HR'; 'Croatia'='HR'; '斯洛文尼亚'='SI'; 'Slovenia'='SI'; '塞尔维亚'='RS'; 'Serbia'='RS'
    '爱沙尼亚'='EE'; 'Estonia'='EE'; '拉脱维亚'='LV'; 'Latvia'='LV'; '立陶宛'='LT'; 'Lithuania'='LT'
    '马耳他'='MT'; 'Malta'='MT'; '塞浦路斯'='CY'; 'Cyprus'='CY'; '土耳其'='TR'; 'Turkey'='TR'
    '以色列'='IL'; 'Israel'='IL'; '阿联酋'='AE'; 'United Arab Emirates'='AE'; '沙特阿拉伯'='SA'; 'Saudi Arabia'='SA'
    '卡塔尔'='QA'; 'Qatar'='QA'; '科威特'='KW'; 'Kuwait'='KW'; '巴林'='BH'; 'Bahrain'='BH'
    '阿曼'='OM'; 'Oman'='OM'; '约旦'='JO'; 'Jordan'='JO'; '黎巴嫩'='LB'; 'Lebanon'='LB'
    '伊朗'='IR'; 'Iran'='IR'; '伊拉克'='IQ'; 'Iraq'='IQ'; '格鲁吉亚'='GE'; 'Georgia'='GE'
    '亚美尼亚'='AM'; 'Armenia'='AM'; '阿塞拜疆'='AZ'; 'Azerbaijan'='AZ'
    '巴西'='BR'; 'Brazil'='BR'; '墨西哥'='MX'; 'Mexico'='MX'; '阿根廷'='AR'; 'Argentina'='AR'
    '智利'='CL'; 'Chile'='CL'; '哥伦比亚'='CO'; 'Colombia'='CO'; '秘鲁'='PE'; 'Peru'='PE'
    '厄瓜多尔'='EC'; 'Ecuador'='EC'; '乌拉圭'='UY'; 'Uruguay'='UY'; '巴拉圭'='PY'; 'Paraguay'='PY'
    '玻利维亚'='BO'; 'Bolivia'='BO'; '委内瑞拉'='VE'; 'Venezuela'='VE'; '巴拿马'='PA'; 'Panama'='PA'
    '哥斯达黎加'='CR'; 'Costa Rica'='CR'; '危地马拉'='GT'; 'Guatemala'='GT'; '多米尼加'='DO'; 'Dominican Republic'='DO'
    '波多黎各'='PR'; 'Puerto Rico'='PR'; '牙买加'='JM'; 'Jamaica'='JM'; '古巴'='CU'; 'Cuba'='CU'
    '南非'='ZA'; 'South Africa'='ZA'; '埃及'='EG'; 'Egypt'='EG'; '摩洛哥'='MA'; 'Morocco'='MA'
    '阿尔及利亚'='DZ'; 'Algeria'='DZ'; '突尼斯'='TN'; 'Tunisia'='TN'; '尼日利亚'='NG'; 'Nigeria'='NG'
    '肯尼亚'='KE'; 'Kenya'='KE'; '坦桑尼亚'='TZ'; 'Tanzania'='TZ'; '乌干达'='UG'; 'Uganda'='UG'
    '加纳'='GH'; 'Ghana'='GH'; '埃塞俄比亚'='ET'; 'Ethiopia'='ET'; '毛里求斯'='MU'; 'Mauritius'='MU'
    '塞舌尔'='SC'; 'Seychelles'='SC'; '斐济'='FJ'; 'Fiji'='FJ'; '巴布亚新几内亚'='PG'; 'Papua New Guinea'='PG'
    '关岛'='GU'; 'Guam'='GU'; '阿尔巴尼亚'='AL'; 'Albania'='AL'; '北马其顿'='MK'; 'North Macedonia'='MK'
    '波黑'='BA'; 'Bosnia and Herzegovina'='BA'; '摩尔多瓦'='MD'; 'Moldova'='MD'; '卢旺达'='RW'; 'Rwanda'='RW'
}
function Get-CountryFlag([string]$geo) {
    $country = ($geo -split '-')[0].Trim()
    if (-not $countryIsoMap.ContainsKey($country)) { return '' }
    $iso = $countryIsoMap[$country]
    $chars = foreach ($ch in $iso.ToCharArray()) {
        [char]::ConvertFromUtf32(0x1F1E6 + ([int]$ch - 65))
    }
    return ($chars -join '')
}

# ---------- 唯一命名（自动拼国旗 + 归属地） ----------
function Get-UniqueName([string]$base, [string]$ipForGeo = $null) {
    if ([string]::IsNullOrWhiteSpace($base)) { $base = 'node' }
    $base = $base.Trim()

    if ($ipForGeo) {
        $geo = Get-IPLocation $ipForGeo
        if ($geo) { $base = "$(Get-CountryFlag $geo)[$geo] $base" }
    }

    $name = $base; $i = 1
    while ($proxyNames.Contains($name)) { $name = "${base}_$i"; $i++ }
    $proxyNames.Add($name) | Out-Null
    return $name
}

# ---------- 1. Clash Meta 节点 ----------
$clashUrls = @(
    for ($i = 1; $i -le 6; $i++) {
        "https://gitlab.com/free9999/ipupdate/-/raw/master/backup/img/1/2/ipp/clash.meta2/$i/config.yaml"
    }
    for ($q = 1; $q -le 4; $q++) {
        "https://gitlab.com/free9999/ipupdate/-/raw/master/backup/img/1/2/ip/quick/$q/config.yaml"
    }
)

foreach ($url in $clashUrls) {
    Write-Host "Downloading Clash node: $url ..." -ForegroundColor Cyan
    try {
        $content = (Invoke-WebRequest -Uri $url -TimeoutSec 40 -UseBasicParsing).Content
        if (-not $content) { continue }
        $content = $content -replace "`0", ""
        $lines = $content -split "`r?`n"

        $section = ''            # '' | 'proxies' | 'other'
        $block   = $null
        $srvName = $null

        $flush = {
            if ($block -and $block.Count -gt 0) {
                $type = ''
                $port = ''
                foreach ($ln in $block) {
                    if ($ln -match '^\s+type:\s*(\S+)')   { $type = $Matches[1] }
                    if ($ln -match '^\s+port:\s*(\d+)')   { $port = $Matches[1] }
                }
                $key = "$type|$srvName|$port"
                if ($type -and $srvName -and $seenKeys.Contains($key)) {
                    # 重复，跳过
                } else {
                    if ($type -and $srvName) { $seenKeys.Add($key) | Out-Null }
                    $nm = Get-UniqueName ($(if ($srvName) { $srvName } else { 'clash_node' })) $srvName
                    $block[0] = "  - name: '$nm'"
                    $proxies.AddRange($block)
                }
            }
            $block = $null; $srvName = $null
        }

        foreach ($raw in $lines) {
            $line = $raw -replace '[\u00A0\u3000]', ' '

            if ($line -match '^proxies\s*:\s*$')       { & $flush; $section = 'proxies'; continue }
            if ($line -match '^[a-zA-Z_-][\w-]*\s*:')   { & $flush; $section = 'other';   continue }
            if ($section -ne 'proxies') { continue }
            if ($line.Trim() -eq '' -or $line -match '^\s*#') { continue }

            if ($line -match '^\s{1,4}-\s*name\s*:') {
                & $flush
                $block = New-Object System.Collections.Generic.List[string]
                $block.Add("  - name: '__PENDING__'")
                continue
            }
            if ($line -match '^\s{1,4}-\s*\{') { & $flush; continue }

            if ($block) {
                if (-not $srvName -and $line -match '^\s*server\s*:\s*(.+)$') {
                    $srvName = $Matches[1].Trim(' "''')
                }
                $indent = ($line -replace '^(\s*).*', '$1').Length
                $attr   = $line.TrimStart()
                if ($indent -le 4) {
                    $block.Add("    $attr")
                } else {
                    $block.Add($line)
                }
            }
        }
        & $flush
        Write-Host "  -> Clash proxies so far: $($proxyNames.Count)" -ForegroundColor DarkGray
    }
    catch {
        Write-Host "Skipped Clash URL: $url -> $($_.Exception.Message)" -ForegroundColor Yellow
    }
}

# ---------- 2. Mieru ----------
$mieruUrls = @(
    "https://gitlab.com/free9999/ipupdate/-/raw/master/backup/img/1/2/ipp/mieru/1/config.json",
    "https://gitlab.com/free9999/ipupdate/-/raw/master/backup/img/1/2/ipp/mieru/2/config.json"
)
foreach ($mUrl in $mieruUrls) {
    Write-Host "Downloading Mieru node: $mUrl ..." -ForegroundColor Cyan
    try {
        $mData = (Invoke-WebRequest -Uri $mUrl -TimeoutSec 40 -UseBasicParsing).Content | ConvertFrom-Json
        foreach ($prof in $mData.profiles) {
            $uName = $prof.user.name
            $uPass = $prof.user.password
            foreach ($srv in $prof.servers) {
                $hostAddr = if ($srv.ipAddress) { $srv.ipAddress } else { $srv.domainName }
                if (-not $hostAddr) { continue }
                foreach ($pb in $srv.portBindings) {
                    $port  = $pb.port
                    # transport 保留源数据大写 TCP/UDP
                    $trans = if ($pb.protocol) { $pb.protocol.ToString() } else { 'TCP' }
                    $key = "mieru|$hostAddr|$port"
                    if ($seenKeys.Contains($key)) { continue }
                    $seenKeys.Add($key) | Out-Null
                    $nm = Get-UniqueName $hostAddr $hostAddr
                    $proxies.Add("  - name: '$nm'")
                    $proxies.Add("    type: mieru")
                    $proxies.Add("    server: $hostAddr")
                    $proxies.Add("    port: $port")
                    $proxies.Add("    transport: $trans")
                    $proxies.Add("    username: '$uName'")
                    $proxies.Add("    password: '$uPass'")
                    $proxies.Add("    multiplexing: MULTIPLEXING_LOW")
                }
            }
        }
    }
    catch { Write-Host "Skipped Mieru URL: $mUrl -> $($_.Exception.Message)" -ForegroundColor Yellow }
}

# ---------- 3. Hysteria 1 ----------
$hysteriaUrls = for ($j = 1; $j -le 4; $j++) {
    "https://gitlab.com/free9999/ipupdate/-/raw/master/backup/img/1/2/ipp/hysteria/$j/config.json"
}
foreach ($hUrl in $hysteriaUrls) {
    Write-Host "Downloading Hysteria 1 node: $hUrl ..." -ForegroundColor Cyan
    try {
        $hData = (Invoke-WebRequest -Uri $hUrl -TimeoutSec 40 -UseBasicParsing).Content | ConvertFrom-Json
        if (-not $hData.server) { continue }
        if ($hData.server -notmatch '^(.+):(\d+)$') { continue }
        $hHost = $Matches[1]; $hPort = $Matches[2]
        $key = "hysteria|$hHost|$hPort"
        if ($seenKeys.Contains($key)) { continue }
        $seenKeys.Add($key) | Out-Null
        $nm = Get-UniqueName $hHost $hHost
        $proxies.Add("  - name: '$nm'")
        $proxies.Add("    type: hysteria")
        $proxies.Add("    server: $hHost")
        $proxies.Add("    port: $hPort")
        if ($hData.auth_str) { $proxies.Add("    auth-str: $($hData.auth_str)") }
        if ($hData.server_name) { $proxies.Add("    sni: $($hData.server_name)") }
        if ($null -ne $hData.insecure) { $proxies.Add("    skip-cert-verify: $($hData.insecure.ToString().ToLower())") }
        if ($hData.alpn) {
            $proxies.Add("    alpn:")
            if ($hData.alpn -is [array]) { foreach ($a in $hData.alpn) { $proxies.Add("      - $a") } }
            else { $proxies.Add("      - $($hData.alpn)") }
        }
        if ($hData.protocol) { $proxies.Add("    protocol: $($hData.protocol)") }
        if ($hData.up_mbps)   { $proxies.Add("    up: `"$($hData.up_mbps) Mbps`"") }
        if ($hData.down_mbps) { $proxies.Add("    down: `"$($hData.down_mbps) Mbps`"") }
    }
    catch { Write-Host "Skipped Hysteria 1 URL: $hUrl -> $($_.Exception.Message)" -ForegroundColor Yellow }
}

# ---------- 4. Hysteria 2 ----------
$hysteria2Urls = for ($k = 1; $k -le 4; $k++) {
    "https://gitlab.com/free9999/ipupdate/-/raw/master/backup/img/1/2/ipp/hysteria2/$k/config.json"
}
foreach ($h2Url in $hysteria2Urls) {
    Write-Host "Downloading Hysteria 2 node: $h2Url ..." -ForegroundColor Cyan
    try {
        $h2Data = (Invoke-WebRequest -Uri $h2Url -TimeoutSec 40 -UseBasicParsing).Content | ConvertFrom-Json
        if (-not $h2Data.server) { continue }
        $h2Host = ""; $h2Port = ""
        if ($h2Data.server -match '^\[(.+)\]:(\d+)$') { $h2Host = $Matches[1]; $h2Port = $Matches[2] }
        elseif ($h2Data.server -match '^(.+):(\d+)$') { $h2Host = $Matches[1]; $h2Port = $Matches[2] }
        if (-not ($h2Host -and $h2Port)) { continue }
        $key = "hysteria2|$h2Host|$h2Port"
        if ($seenKeys.Contains($key)) { continue }
        $seenKeys.Add($key) | Out-Null
        $nm = Get-UniqueName $h2Host $h2Host
        $proxies.Add("  - name: '$nm'")
        $proxies.Add("    type: hysteria2")
        $proxies.Add("    server: $h2Host")
        $proxies.Add("    port: $h2Port")
        if ($h2Data.auth) { $proxies.Add("    password: $($h2Data.auth)") }
        if ($h2Data.tls) {
            if ($h2Data.tls.sni) { $proxies.Add("    sni: $($h2Data.tls.sni)") }
            if ($null -ne $h2Data.tls.insecure) { $proxies.Add("    skip-cert-verify: $($h2Data.tls.insecure.ToString().ToLower())") }
        }
        if ($h2Data.bandwidth) {
            if ($h2Data.bandwidth.up)   { $proxies.Add("    up: `"$($h2Data.bandwidth.up)`"") }
            if ($h2Data.bandwidth.down) { $proxies.Add("    down: `"$($h2Data.bandwidth.down)`"") }
        }
    }
    catch { Write-Host "Skipped Hysteria 2 URL: $h2Url -> $($_.Exception.Message)" -ForegroundColor Yellow }
}

# ---------- 5. Xray VLESS + XHTTP + Reality ----------
$xrayUrls = for ($x = 1; $x -le 4; $x++) {
    "https://gitlab.com/free9999/ipupdate/-/raw/master/backup/img/1/2/ip/xray/$x/config.json"
}
foreach ($xUrl in $xrayUrls) {
    Write-Host "Downloading Xray node: $xUrl ..." -ForegroundColor Cyan
    try {
        $xData = (Invoke-WebRequest -Uri $xUrl -TimeoutSec 40 -UseBasicParsing).Content | ConvertFrom-Json
        foreach ($outbound in $xData.outbounds) {
            if ($outbound.protocol -ne 'vless' -or -not $outbound.settings.vnext) { continue }
            foreach ($vnext in $outbound.settings.vnext) {
                $xServer = $vnext.address; $xPort = $vnext.port
                $xUuid = if ($vnext.users -and $vnext.users.Count -gt 0) { $vnext.users[0].id } else { $null }
                $stream = $outbound.streamSettings
                if (-not $stream) { continue }
                $xNetwork  = $stream.network
                $xSecurity = $stream.security
                $xSni = $null; $xPublicKey = $null; $xShortId = $null
                if ($stream.realitySettings) {
                    $xSni = $stream.realitySettings.serverName
                    $xPublicKey = $stream.realitySettings.publicKey
                    $xShortId = $stream.realitySettings.shortId
                }
                $xPath = $null; $xMode = $null
                if ($stream.xhttpSettings) {
                    $xPath = $stream.xhttpSettings.path
                    $xMode = $stream.xhttpSettings.mode
                }
                if (-not ($xServer -and $xPort)) { continue }
                $key = "vless|$xServer|$xPort"
                if ($seenKeys.Contains($key)) { continue }
                $seenKeys.Add($key) | Out-Null
                $nm = Get-UniqueName $xServer $xServer
                $proxies.Add("  - name: '$nm'")
                $proxies.Add("    type: vless")
                $proxies.Add("    server: $xServer")
                $proxies.Add("    port: $xPort")
                if ($xUuid) { $proxies.Add("    uuid: '$xUuid'") }
                $proxies.Add("    encryption: none")
                if ($xNetwork) { $proxies.Add("    network: $xNetwork") }
                if ($xSecurity -eq 'reality' -or $xSecurity -eq 'tls') { $proxies.Add("    tls: true") }
                if ($xSni) { $proxies.Add("    servername: $xSni") }
                if ($xPublicKey) {
                    $proxies.Add("    reality-opts:")
                    $proxies.Add("      public-key: $xPublicKey")
                    if ($xShortId) { $proxies.Add("      short-id: $xShortId") }
                }
                if ($xPath) {
                    $proxies.Add("    transport:")
                    $proxies.Add("      xhttp:")
                    $proxies.Add("        path: $xPath")
                    if ($xMode) { $proxies.Add("        mode: $xMode") }
                }
                $proxies.Add("    client-fingerprint: chrome")
                $proxies.Add("    udp: true")
            }
        }
    }
    catch { Write-Host "Skipped Xray URL: $xUrl -> $($_.Exception.Message)" -ForegroundColor Yellow }
}

# ---------- 5.5 ShadowQUIC ----------
$shadowQuicUrls = for ($s = 1; $s -le 2; $s++) {
    "https://gitlab.com/free9999/ipupdate/-/raw/master/backup/img/1/2/ip/shadowquic/$s/client.yaml"
}
foreach ($sqUrl in $shadowQuicUrls) {
    Write-Host "Downloading ShadowQUIC node: $sqUrl ..." -ForegroundColor Cyan
    try {
        $sqRaw = (Invoke-WebRequest -Uri $sqUrl -TimeoutSec 40 -UseBasicParsing).Content
        if (-not $sqRaw) { continue }
        $sqRaw = $sqRaw -replace "`0", ""

        # 用最简方式解析 outbound 段的关键字段
        $sqAddr = $null; $sqUser = $null; $sqPass = $null
        $sqSni  = $null; $sqAlpn = @(); $sqMtu = $null; $sqCc = $null

        $inOutbound = $false
        foreach ($raw in ($sqRaw -split "`r?`n")) {
            $line = $raw -replace '[\u00A0\u3000]', ' '
            if ($line -match '^outbound\s*:\s*$') { $inOutbound = $true;  continue }
            if ($line -match '^[a-zA-Z_-][\w-]*\s*:') { $inOutbound = $false; continue }
            if (-not $inOutbound) { continue }

            if ($line -match '^\s+addr\s*:\s*"?([^"\s]+)"?')            { $sqAddr = $Matches[1] }
            if ($line -match '^\s+username\s*:\s*"?([^"\s]+)"?')        { $sqUser = $Matches[1] }
            if ($line -match '^\s+password\s*:\s*"?([^"\s]+)"?')        { $sqPass = $Matches[1] }
            if ($line -match '^\s+server-name\s*:\s*"?([^"\s]+)"?')     { $sqSni  = $Matches[1] }
            if ($line -match '^\s+initial-mtu\s*:\s*(\d+)')             { $sqMtu  = $Matches[1] }
            if ($line -match '^\s+congestion-control\s*:\s*(\S+)')      { $sqCc   = $Matches[1] }
            if ($line -match '^\s+alpn\s*:\s*\[(.+)\]') {
                $sqAlpn = $Matches[1] -split ',' | ForEach-Object { $_.Trim().Trim('"', "'") }
            }
        }

        if (-not $sqAddr) { continue }
        $sqHost = ""; $sqPort = ""
        if ($sqAddr -match '^\[(.+)\]:(\d+)$') { $sqHost = $Matches[1]; $sqPort = $Matches[2] }
        elseif ($sqAddr -match '^(.+):(\d+)$') { $sqHost = $Matches[1]; $sqPort = $Matches[2] }
        if (-not ($sqHost -and $sqPort)) { continue }

        $key = "shadowquic|$sqHost|$sqPort"
        if ($seenKeys.Contains($key)) { continue }
        $seenKeys.Add($key) | Out-Null

        $nm = Get-UniqueName $sqHost $sqHost
        $proxies.Add("  - name: '$nm'")
        $proxies.Add("    type: shadowquic")
        $proxies.Add("    server: $sqHost")
        $proxies.Add("    port: $sqPort")
        if ($sqUser) { $proxies.Add("    username: '$sqUser'") }
        if ($sqPass) { $proxies.Add("    password: '$sqPass'") }
        if ($sqSni)  { $proxies.Add("    sni: $sqSni") }
        if ($sqAlpn.Count -gt 0) {
            $proxies.Add("    alpn:")
            foreach ($a in $sqAlpn) { $proxies.Add("      - $a") }
        }
        if ($sqMtu) { $proxies.Add("    initial-mtu: $sqMtu") }
        if ($sqCc)  { $proxies.Add("    congestion-control: $sqCc") }
        $proxies.Add("    skip-cert-verify: true")
        $proxies.Add("    udp: true")
    }
    catch { Write-Host "Skipped ShadowQUIC URL: $sqUrl -> $($_.Exception.Message)" -ForegroundColor Yellow }
}

# ---------- 5.6 sing-box ----------
$singboxUrls = for ($sb = 1; $sb -le 2; $sb++) {
    "https://gitlab.com/free9999/ipupdate/-/raw/master/backup/img/1/2/ip/singbox/$sb/config.json"
}
foreach ($sbUrl in $singboxUrls) {
    Write-Host "Downloading sing-box node: $sbUrl ..." -ForegroundColor Cyan
    try {
        $sbData = (Invoke-WebRequest -Uri $sbUrl -TimeoutSec 40 -UseBasicParsing).Content | ConvertFrom-Json
        if (-not $sbData.outbounds) { continue }

        foreach ($ob in $sbData.outbounds) {
            $obType = $ob.type
            if (-not $obType -or $obType -eq 'direct' -or $obType -eq 'block' -or $obType -eq 'dns') { continue }

            $sbHost = $ob.server
            $sbPort = $ob.server_port
            if (-not ($sbHost -and $sbPort)) { continue }

            $key = "$obType|$sbHost|$sbPort"
            if ($seenKeys.Contains($key)) { continue }
            $seenKeys.Add($key) | Out-Null

            $nm = Get-UniqueName $sbHost $sbHost
            $proxies.Add("  - name: '$nm'")
            $proxies.Add("    type: $obType")
            $proxies.Add("    server: $sbHost")
            $proxies.Add("    port: $sbPort")

            switch ($obType) {
                'hysteria' {
                    if ($ob.auth_str) { $proxies.Add("    auth-str: $($ob.auth_str)") }
                    if ($ob.up_mbps)   { $proxies.Add("    up: `"$($ob.up_mbps) Mbps`"") }
                    if ($ob.down_mbps) { $proxies.Add("    down: `"$($ob.down_mbps) Mbps`"") }
                    if ($ob.tls) {
                        if ($ob.tls.server_name) { $proxies.Add("    sni: $($ob.tls.server_name)") }
                        if ($null -ne $ob.tls.insecure) { $proxies.Add("    skip-cert-verify: $($ob.tls.insecure.ToString().ToLower())") }
                        if ($ob.tls.alpn) {
                            $proxies.Add("    alpn:")
                            foreach ($a in $ob.tls.alpn) { $proxies.Add("      - $a") }
                        }
                    }
                }
                'hysteria2' {
                    if ($ob.password) { $proxies.Add("    password: $($ob.password)") }
                    if ($ob.up_mbps)   { $proxies.Add("    up: `"$($ob.up_mbps) Mbps`"") }
                    if ($ob.down_mbps) { $proxies.Add("    down: `"$($ob.down_mbps) Mbps`"") }
                    if ($ob.tls) {
                        if ($ob.tls.server_name) { $proxies.Add("    sni: $($ob.tls.server_name)") }
                        if ($null -ne $ob.tls.insecure) { $proxies.Add("    skip-cert-verify: $($ob.tls.insecure.ToString().ToLower())") }
                    }
                }
                'vless' {
                    if ($ob.uuid) { $proxies.Add("    uuid: '$($ob.uuid)'") }
                    $proxies.Add("    encryption: none")
                    if ($ob.flow) { $proxies.Add("    flow: $($ob.flow)") }
                    if ($ob.tls) {
                        $proxies.Add("    tls: true")
                        if ($ob.tls.server_name) { $proxies.Add("    servername: $($ob.tls.server_name)") }
                        if ($null -ne $ob.tls.insecure) { $proxies.Add("    skip-cert-verify: $($ob.tls.insecure.ToString().ToLower())") }
                        if ($ob.tls.reality -and $ob.tls.reality.public_key) {
                            $proxies.Add("    reality-opts:")
                            $proxies.Add("      public-key: $($ob.tls.reality.public_key)")
                            if ($ob.tls.reality.short_id) { $proxies.Add("      short-id: $($ob.tls.reality.short_id)") }
                        }
                    }
                    if ($ob.transport) {
                        if ($ob.transport.type -eq 'ws') {
                            $proxies.Add("    network: ws")
                            $proxies.Add("    ws-opts:")
                            $proxies.Add("      path: $($ob.transport.path)")
                            if ($ob.transport.headers.Host) { $proxies.Add("      headers:"); $proxies.Add("        Host: $($ob.transport.headers.Host)") }
                        } elseif ($ob.transport.type -eq 'grpc') {
                            $proxies.Add("    network: grpc")
                            $proxies.Add("    grpc-opts:")
                            $proxies.Add("      grpc-service-name: $($ob.transport.service_name)")
                        }
                    }
                    $proxies.Add("    client-fingerprint: chrome")
                    $proxies.Add("    udp: true")
                }
                'vmess' {
                    if ($ob.uuid) { $proxies.Add("    uuid: '$($ob.uuid)'") }
                    $proxies.Add("    alterId: $(if ($null -ne $ob.alter_id) { $ob.alter_id } else { 0 })")
                    $proxies.Add("    cipher: auto")
                    if ($ob.tls) {
                        $proxies.Add("    tls: true")
                        if ($ob.tls.server_name) { $proxies.Add("    servername: $($ob.tls.server_name)") }
                        if ($null -ne $ob.tls.insecure) { $proxies.Add("    skip-cert-verify: $($ob.tls.insecure.ToString().ToLower())") }
                    }
                    if ($ob.transport -and $ob.transport.type -eq 'ws') {
                        $proxies.Add("    network: ws")
                        $proxies.Add("    ws-opts:")
                        $proxies.Add("      path: $($ob.transport.path)")
                        if ($ob.transport.headers.Host) { $proxies.Add("      headers:"); $proxies.Add("        Host: $($ob.transport.headers.Host)") }
                    }
                    $proxies.Add("    udp: true")
                }
                'trojan' {
                    if ($ob.password) { $proxies.Add("    password: $($ob.password)") }
                    if ($ob.tls) {
                        if ($ob.tls.server_name) { $proxies.Add("    sni: $($ob.tls.server_name)") }
                        if ($null -ne $ob.tls.insecure) { $proxies.Add("    skip-cert-verify: $($ob.tls.insecure.ToString().ToLower())") }
                    }
                    $proxies.Add("    udp: true")
                }
                'shadowsocks' {
                    if ($ob.method) { $proxies.Add("    cipher: $($ob.method)") }
                    if ($ob.password) { $proxies.Add("    password: $($ob.password)") }
                    $proxies.Add("    udp: true")
                }
                default {
                    Write-Host "Unsupported sing-box outbound type: $obType (skipped)" -ForegroundColor DarkYellow
                    # 已写入的 name/type/server/port 需要回滚，否则会留下半截条目
                    $proxies.RemoveRange($proxies.Count - 4, 4)
                    $seenKeys.Remove($key) | Out-Null
                }
            }
        }
    }
    catch { Write-Host "Skipped sing-box URL: $sbUrl -> $($_.Exception.Message)" -ForegroundColor Yellow }
}

# ---------- 6. 组装 ----------
# 类型汇总
$typeCount = @{}
foreach ($p in $proxies) {
    if ($p -match '^\s+type:\s*(\S+)') {
        $t = $Matches[1]
        if ($typeCount.ContainsKey($t)) { $typeCount[$t]++ } else { $typeCount[$t] = 1 }
    }
}
Write-Host "`n===== 抓取汇总 =====" -ForegroundColor Green
foreach ($k in $typeCount.Keys) { Write-Host ("  {0}: {1}" -f $k, $typeCount[$k]) -ForegroundColor Cyan }
Write-Host "====================`n" -ForegroundColor Green

if ($proxyNames.Count -eq 0) {
    Write-Host "Error: No proxies found!" -ForegroundColor Red
    exit 1
}

$finalOut = New-Object System.Collections.Generic.List[string]
$finalOut.Add('secret: https://github.com/Alvin9999-newpac/fanqiang')
$finalOut.Add('mixed-port: 7890')
$finalOut.Add('allow-lan: false')
$finalOut.Add('log-level: info')
$finalOut.Add('dns:')
$finalOut.Add('  enabled: true')
$finalOut.Add('  nameserver:')
$finalOut.Add('    - 119.29.29.29')
$finalOut.Add('    - 223.5.5.5')
$finalOut.Add('  fallback-filter:')
$finalOut.Add('    geoip: false')
$finalOut.Add('    ipcidr:')
$finalOut.Add('      - 240.0.0.0/4')
$finalOut.Add('      - 0.0.0.0/32')
$finalOut.Add('proxies:')
$finalOut.AddRange([string[]]$proxies)
$finalOut.Add('proxy-groups:')
$finalOut.Add('  - name: 🚀 节点选择')
$finalOut.Add('    type: select')
$finalOut.Add('    proxies:')
$finalOut.Add('      - ♻️ 自动选择')
$finalOut.Add('      - DIRECT')
foreach ($pn in $proxyNames) { $finalOut.Add("      - '$pn'") }
$finalOut.Add('  - name: ♻️ 自动选择')
$finalOut.Add('    type: url-test')
$finalOut.Add("    url: 'https://www.gstatic.com/generate_204'")
$finalOut.Add('    interval: 300')
$finalOut.Add('    proxies:')
foreach ($pn in $proxyNames) { $finalOut.Add("      - '$pn'") }
$finalOut.Add('rules:')
$finalOut.Add('  - MATCH,🚀 节点选择')

# 备份上一版（保留在当前文件夹）
if (Test-Path 'config.yaml') {
    if (Test-Path 'config.yaml_backup') { Remove-Item 'config.yaml_backup' -Force }
    Copy-Item 'config.yaml' 'config.yaml_backup' -Force
}

[System.IO.File]::WriteAllLines('config.yaml', $finalOut, [System.Text.UTF8Encoding]::new($false))
Write-Host "Success! Total proxies merged: $($proxyNames.Count), saved to config.yaml" -ForegroundColor Green
