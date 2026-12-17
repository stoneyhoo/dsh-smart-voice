;(function () {
  if (typeof window === 'undefined') return
  window.__ModuleLoader__.load({
    id: 'dsh-smart-voice',
    factory: function (require) {
      var ROOT_ID = 'dsh-smart-voice-root'
      var clientReport = { at: 0, stage: 'factory' }
      function report(stage, detail) {
        var encoded = detail === undefined || detail === null
          ? null
          : typeof detail === 'string' ? detail.slice(0, 800) : JSON.stringify(detail).slice(0, 800)
        clientReport = { at: Date.now(), stage: stage, detail: encoded }
        try {
          fetch('/voice/client-log', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            keepalive: true,
            body: JSON.stringify(clientReport),
          }).catch(function () {})
        } catch (error) { /* ignore */ }
      }
      var api = function (route) { return '/voice/' + route }

      var CSS = [
        ':host{all:initial}',
        '*{box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}',
        '.dock{position:fixed;right:22px;bottom:22px;z-index:2147483000;display:flex;flex-direction:column;align-items:flex-end;gap:10px}',
        '.orb{width:54px;height:54px;border-radius:50%;border:1px solid rgba(120,190,255,.45);background:radial-gradient(circle at 35% 30%,#2b4d74,#101722 70%);color:#dbe9ff;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 10px 30px rgba(0,0,0,.45),0 0 0 6px rgba(70,130,200,.06);transition:transform .18s ease,box-shadow .18s ease}',
        '.orb:hover{transform:translateY(-1px);box-shadow:0 14px 34px rgba(0,0,0,.5),0 0 0 8px rgba(70,130,200,.1)}',
        '.orb.live{border-color:rgba(120,255,190,.65);background:radial-gradient(circle at 35% 30%,#1f6b4c,#0d1a15 70%);color:#d7ffe9}',
        '.orb.hot{border-color:rgba(255,140,140,.8);background:radial-gradient(circle at 35% 30%,#7a2b2b,#1a0f0f 70%);color:#ffe1e1}',
        '.orb svg{width:24px;height:24px;display:block}',
        '.sheet{position:absolute;top:46px;right:0;bottom:0;left:0;background:#0c1017;display:none;flex-direction:column;gap:10px;padding:14px;overflow-y:auto;overflow-x:hidden;z-index:5;scrollbar-width:thin;scrollbar-color:rgba(120,160,210,.22) transparent}',
        '.sheet::-webkit-scrollbar{width:8px;height:8px}',
        '.sheet::-webkit-scrollbar-track{background:transparent}',
        '.sheet::-webkit-scrollbar-thumb{background:rgba(120,160,210,.18);border-radius:8px;border:2px solid transparent;background-clip:content-box}',
        '.sheet:hover::-webkit-scrollbar-thumb{background:rgba(120,160,210,.42);background-clip:content-box}',
        '.sheet.open{display:flex}',
        '.srow{display:flex;align-items:center;gap:10px;font-size:12px;color:#cfe0f5}',
        '.srow label{width:58px;flex:none;color:#8fa3bb}',
        '.srow input[type=range]{flex:1;accent-color:#4ade80}',
        '.srow select,.srow input[type=text]{flex:1;background:rgba(120,160,210,.1);border:1px solid rgba(120,160,210,.24);color:#dbe9ff;border-radius:8px;padding:4px 6px;font-size:12px}',
        '.sval{width:52px;text-align:right;flex:none;color:#9fb4cc;font-variant-numeric:tabular-nums}',
        '.panel{width:404px;position:relative;height:auto;max-height:min(76vh,640px);min-width:320px;min-height:240px;display:none;flex-direction:column;background:rgba(14,18,26,.96);border:1px solid rgba(120,160,210,.22);border-radius:16px;box-shadow:0 24px 60px rgba(0,0,0,.55);overflow:hidden;backdrop-filter:blur(14px);resize:both}',
        '.panel.open{display:flex}',
        '.head{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid rgba(120,160,210,.14)}',
        '.title{font-size:13px;font-weight:600;color:#e6eeff;letter-spacing:.2px}',
        '.dot{width:7px;height:7px;border-radius:50%;background:#5a6a80}',
        '.dot.on{background:#4ade80;box-shadow:0 0 8px rgba(74,222,128,.8)}',
        '.dot.busy{background:#f5c451}',
        '.conn{font-size:10px;line-height:1;padding:2px 6px;border-radius:9px;border:1px solid rgba(120,190,255,.3);color:#9fb6d4;white-space:nowrap}',
        '.conn.ok{color:#7ee0a8;border-color:rgba(120,255,190,.4)}',
        '.conn.retry{color:#ffd479;border-color:rgba(255,212,121,.45)}',
        '.conn.dead{color:#ff9a9a;border-color:rgba(255,120,120,.5)}',
        '.spacer{flex:1}',
        '.btn{border:1px solid rgba(120,160,210,.28);background:rgba(120,160,210,.08);color:#cfe0f5;font-size:12px;padding:5px 10px;border-radius:8px;cursor:pointer;transition:background .15s ease}',
        '.btn:hover{background:rgba(120,160,210,.18)}',
        '.btn.primary{border-color:rgba(120,255,190,.4);background:rgba(74,222,128,.14);color:#c9ffe1}',
        '.btn.danger{border-color:rgba(255,140,140,.4);background:rgba(255,120,120,.12);color:#ffd7d7}',
        '.body{padding:12px 14px;overflow-y:auto;overflow-x:hidden;display:flex;flex-direction:column;gap:10px;min-height:0;flex:1 1 auto;scrollbar-width:thin;scrollbar-color:rgba(120,160,210,.22) transparent}',
        '.body::-webkit-scrollbar{width:8px;height:8px}',
        '.body::-webkit-scrollbar-track{background:transparent}',
        '.body::-webkit-scrollbar-thumb{background:rgba(120,160,210,.18);border-radius:8px;border:2px solid transparent;background-clip:content-box;transition:background .2s ease}',
        '.body:hover::-webkit-scrollbar-thumb{background:rgba(120,160,210,.42);background-clip:content-box}',
        '.body::-webkit-scrollbar-corner{background:transparent}',
        '.row{display:flex;gap:8px;align-items:flex-start}',
        '.who{font-size:11px;color:#7f93ad;width:34px;flex:none;padding-top:2px}',
        '.bubble{font-size:13px;line-height:1.55;color:#e3ecf8;background:rgba(120,160,210,.09);border:1px solid rgba(120,160,210,.14);border-radius:10px;padding:7px 10px;white-space:pre-wrap;word-break:break-word;flex:1}',
        '.bubble.me{background:rgba(74,222,128,.08);border-color:rgba(74,222,128,.22)}',
        '.bubble.tip{background:rgba(245,196,81,.08);border-color:rgba(245,196,81,.22);color:#f6e3b6}',
        '.bubble.err{background:rgba(255,120,120,.1);border-color:rgba(255,120,120,.3);color:#ffd7d7}',
        '.foot{display:flex;flex-direction:column;gap:6px;padding:9px 12px 10px;border-top:1px solid rgba(120,160,210,.14)}',
        '.hintrow{display:flex;align-items:center}',
        '.btnrow{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
        '.btnrow .btn{flex:1;text-align:center;padding:5px 4px;white-space:nowrap}',
        '.hint{font-size:11px;color:#7f93ad;flex:1;line-height:1.4}',
        '.meter{height:3px;border-radius:2px;background:rgba(120,160,210,.18);overflow:hidden;width:100%;margin-top:6px}',
        '.meter i{display:block;height:100%;width:0;background:linear-gradient(90deg,#4ade80,#7fc4ff);transition:width .08s linear}',
        '.list{display:flex;flex-direction:column;gap:6px}',
        '.item{display:flex;gap:8px;align-items:center;font-size:12px;color:#c6d6ea;padding:6px 8px;border-radius:8px;background:rgba(120,160,210,.06);border:1px solid rgba(120,160,210,.1);cursor:pointer}',
        '.item:hover{background:rgba(120,160,210,.14)}',
        '.taskscroll{max-height:42vh;overflow-y:auto;scrollbar-width:thin;scrollbar-color:rgba(120,160,210,.22) transparent}',
        '.taskscroll::-webkit-scrollbar{width:8px}',
        '.taskscroll::-webkit-scrollbar-thumb{background:rgba(120,160,210,.18);border-radius:8px;border:2px solid transparent;background-clip:content-box}',
        '.item.sel{border-color:rgba(74,222,128,.55);background:rgba(74,222,128,.1)}',
        '.item.sel b{color:#b9ffd6}',
        '.item{flex-direction:column;align-items:stretch;gap:2px}',
        '.meta{display:flex;align-items:flex-start;gap:8px}',
        '.item b{font-weight:600;color:#e6eeff;flex:1;white-space:normal;word-break:break-word;line-height:1.4;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}',
        '.sub{font-size:11px;color:#8497ad;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
        '.tag{font-size:10px;padding:1px 6px;border-radius:999px;border:1px solid rgba(120,160,210,.3);color:#9fb4cc;flex:none;margin-left:4px;margin-top:1px;white-space:nowrap}',
        '.tag.run{color:#f5c451;border-color:rgba(245,196,81,.4)}',
      ].join('')

      var state = {
        mounted: false,
        micOn: false,
        busy: false,
        sessionId: null,
        autoReport: true,
        ackEnabled: true,
        // 首句要等 Edge 1.8 秒，这段时间耳朵是空的：用预合成好的应答占住，
        // 缓存命中时 0 毫秒，真正的答案随后接上。声明放在最前面，mount 时就能用。
        ackPhrases: ['收到，我看看。', '好，我看一下。', '嗯，我查一下。'],
        broadcastMode: 'summary',
        inputMode: 'composer',
        endpointMs: 2000,
        rate: 0,
        volume: 1,
        voiceGate: true,
        fixAsr: true,
        voice: 'zh-CN-XiaoxiaoNeural',
        adoptNextDelta: false,
        speaking: false,
        pendingSpeech: 0,
      }

      function el(tag, attrs, children) {
        var node = document.createElement(tag)
        if (attrs) for (var key in attrs) {
          if (key === 'text') node.textContent = attrs[key]
          else if (key === 'style') node.setAttribute('style', attrs[key])
          else node.setAttribute(key, attrs[key])
        }
        for (var i = 0; i < (children || []).length; i += 1) node.appendChild(children[i])
        return node
      }

      function encodeWav(samples, sampleRate) {
        var buffer = new ArrayBuffer(44 + samples.length * 2)
        var view = new DataView(buffer)
        function writeString(offset, value) {
          for (var i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i))
        }
        writeString(0, 'RIFF')
        view.setUint32(4, 36 + samples.length * 2, true)
        writeString(8, 'WAVE')
        writeString(12, 'fmt ')
        view.setUint32(16, 16, true)
        view.setUint16(20, 1, true)
        view.setUint16(22, 1, true)
        view.setUint32(24, sampleRate, true)
        view.setUint32(28, sampleRate * 2, true)
        view.setUint16(32, 2, true)
        view.setUint16(34, 16, true)
        writeString(36, 'data')
        view.setUint32(40, samples.length * 2, true)
        var offset = 44
        for (var i = 0; i < samples.length; i += 1) {
          var value = Math.max(-1, Math.min(1, samples[i]))
          view.setInt16(offset, value < 0 ? value * 0x8000 : value * 0x7fff, true)
          offset += 2
        }
        return new Uint8Array(buffer)
      }

      function resample(input, fromRate, toRate) {
        if (fromRate === toRate) return input
        var ratio = fromRate / toRate
        var length = Math.max(1, Math.floor(input.length / ratio))
        var out = new Float32Array(length)
        for (var i = 0; i < length; i += 1) {
          var position = i * ratio
          var index = Math.floor(position)
          var next = Math.min(index + 1, input.length - 1)
          var weight = position - index
          out[i] = input[index] * (1 - weight) + input[next] * weight
        }
        return out
      }

      function toBase64(bytes) {
        var text = ''
        var chunk = 0x8000
        for (var i = 0; i < bytes.length; i += chunk) {
          text += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk))
        }
        return btoa(text)
      }

      function mount() {
        if (state.mounted) return
        state.disposed = false
        if (!document.body) {
          report('deferred-dom', 'body missing, waiting DOMContentLoaded')
          document.addEventListener('DOMContentLoaded', mount, { once: true })
          return
        }
        var previous = document.getElementById(ROOT_ID)
        if (previous) previous.remove()

        var host = document.createElement('div')
        host.id = ROOT_ID
        var shadow = host.attachShadow({ mode: 'open' })
        var style = document.createElement('style')
        style.textContent = CSS
        shadow.appendChild(style)

        var dock = el('div', { class: 'dock' })
        var panel = el('div', { class: 'panel' })
        try {
          var savedSize = JSON.parse(localStorage.getItem('dsh-voice-panel-size') || 'null')
          if (savedSize && savedSize.w >= 300 && savedSize.h >= 240) {
            panel.style.width = savedSize.w + 'px'
            panel.style.height = savedSize.h + 'px'
            panel.style.maxHeight = 'none'
          }
        } catch (error) { /* ignore */ }
        var orb = el('button', { class: 'orb', title: '语音助手（点击展开）' })
        orb.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0"/><path d="M12 18v3"/></svg>'

        var headDot = el('span', { class: 'dot' })
        var connChip = el('span', { class: 'conn', text: '连接中' })
        var headTitle = el('div', { class: 'title', text: '语音助手' })
        var btnSessions = el('button', { class: 'btn', text: '任务' })
        var btnGear = el('button', { class: 'btn', text: '设置' })
        var btnClose = el('button', { class: 'btn', text: '收起' })
        var head = el('div', { class: 'head' }, [headDot, headTitle, connChip, el('span', { class: 'spacer' }), btnSessions, btnGear, btnClose])

        var body = el('div', { class: 'body' })
        var meter = el('div', { class: 'meter' }, [el('i', {})])
        var meterFill = meter.firstChild
        var hint = el('div', { class: 'hint', text: '点「开始对话」，说完停顿 2 秒自动发送' })
        var btnMic = el('button', { class: 'btn primary', text: '开始对话' })
        var btnStop = el('button', { class: 'btn danger', text: '停止' })
        var btnAuto = el('button', { class: 'btn', text: '自动播报: 开' })
        var btnMode = el('button', { class: 'btn', text: '播报: 要点' })
        var btnInput = el('button', { class: 'btn', text: '输入: 对话框' })
        var btnEndpoint = el('button', { class: 'btn', text: '断句: 2.0s' })
        var hintRow = el('div', { class: 'hintrow' }, [hint])
        var btnRow = el('div', { class: 'btnrow' }, [btnMic, btnMode, btnInput, btnEndpoint, btnStop])
        var sheet = el('div', { class: 'sheet' })
        var voiceWrap = segmented([
          { value: 'zh-CN-XiaoxiaoNeural', label: '晓晓' },
          { value: 'zh-CN-YunxiNeural', label: '云希' },
          { value: 'zh-CN-XiaoyiNeural', label: '晓伊' },
          { value: 'zh-CN-YunjianNeural', label: '云健' },
        ], state.voice, '音色', function (value) {
          state.voice = value
          persistSpeechPrefs()
          syncSegments()
          setHint('音色：' + value.replace('zh-CN-', '').replace('Neural', ''))
          void previewVoice(value)
        })
        function appendVoiceOption(value, label) {
          var button = el('button', { class: 'btn' + (value === state.voice ? ' primary' : ''), text: label, 'data-value': String(value) })
          button.onclick = function () {
            voiceWrap.querySelectorAll('.btn').forEach(function (node) { node.classList.remove('primary') })
            button.classList.add('primary')
            state.voice = value
            persistSpeechPrefs()
            syncSegments()
            setHint('音色：' + label)
            void previewVoice(value)
          }
          voiceWrap.appendChild(button)
        }

        async function loadOfficialVoices() {
          try {
            var data = await (await fetch(api('health'))).json()
            var voices = (data && data.tts && data.tts.officialVoices) || []
            for (var i = 0; i < voices.length; i += 1) appendVoiceOption(voices[i], '官方·' + voices[i])
            // 语音识别来源提示：官方语音输入未启用 / 本地模型没下载时，明确告诉用户当前状态。
            var asr = data && data.asr
            if (asr && !asr.available) {
              addBubble('tip', '语音识别不可用：官方「语音输入」Bundle 未启用（设置 → 插件 → 语音输入）')
            } else if (asr && asr.engine === 'local-sensevoice' && !asr.localModelReady) {
              addBubble('tip', '本地 SenseVoice 模型未下载：到 设置 → 插件 → 语音输入 下载本地模型；云端识别可用时不影响使用')
            }
            var py = data && data.python
            if (py && py.ok === false && py.missing && py.missing.length) {
              addBubble('tip', 'Python 依赖缺失：' + py.missing.join('、') + (py.installing ? '（正在自动安装…）' : '（正在尝试自动安装，失败请重跑 install.mjs）'))
            }
          } catch (error) { /* 官方 TTS 不可用就不加按钮 */ }
        }

        var rateValue = el('div', { class: 'sval', text: state.rate + '%' })
        var rateRange = el('input', { type: 'range', min: '-30', max: '30', step: '5', value: String(state.rate) })
        rateRange.oninput = function () { state.rate = Number(rateRange.value); rateValue.textContent = state.rate + '%'; persistSpeechPrefs() }
        var volValue = el('div', { class: 'sval', text: Math.round(state.volume * 100) + '%' })
        var volRange = el('input', { type: 'range', min: '0.3', max: '1', step: '0.1', value: String(state.volume) })
        volRange.oninput = function () { state.volume = Number(volRange.value); volValue.textContent = Math.round(state.volume * 100) + '%'; persistSpeechPrefs() }
        function segmented(values, current, label, onPick) {
          var wrap = el('div', { class: 'btnrow', style: 'flex:1' })
          values.forEach(function (value) {
            var button = el('button', { class: 'btn' + (value.value === current ? ' primary' : ''), text: value.label, 'data-value': String(value.value) })
            button.onclick = function () {
              wrap.querySelectorAll('.btn').forEach(function (node) { node.classList.remove('primary') })
              button.classList.add('primary')
              onPick(value.value)
            }
            wrap.appendChild(button)
          })
          return wrap
        }
        var vpName = '我'
        var vpSamples = 0
        var vpEnrolled = false
        var vpThreshold = 0.55
        var vpStatus = el('div', { class: 'sub', text: '未注册' })
        var vpNameInput = el('input', { type: 'text', value: vpName, placeholder: '这是谁', style: 'flex:1;background:rgba(120,160,210,.1);border:1px solid rgba(120,160,210,.24);color:#dbe9ff;border-radius:8px;padding:4px 6px;font-size:12px' })
        vpNameInput.onchange = async function () {
          vpName = vpNameInput.value.trim() || '我'
          try {
            await fetchWithTimeout(api('voiceprint/config'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: vpName }) }, 8000)
            setHint('声纹名字：' + vpName)
          } catch (error) { /* ignore */ }
        }
        var vpRecordBtn = el('button', { class: 'btn primary', text: '录一句' })
        var vpRedoBtn = el('button', { class: 'btn', text: '重录' })
        var vpSwapBtn = el('button', { class: 'btn danger', text: '换人' })
        var vpEnrollBtn = el('button', { class: 'btn', text: '建模' })
        vpEnrollBtn.onclick = function () { void voiceprintEnroll() }
        var vpGateBtn = el('button', { class: 'btn primary', text: '拦截: 开' })
        vpGateBtn.onclick = function () {
          state.voiceGate = !state.voiceGate
          vpGateBtn.textContent = '拦截: ' + (state.voiceGate ? '开' : '关')
          vpGateBtn.className = 'btn' + (state.voiceGate ? ' primary' : '')
          try { localStorage.setItem('dsh-voice-gate', state.voiceGate ? '1' : '0') } catch (error) { /* ignore */ }
          setHint(state.voiceGate ? '声纹不匹配会被拦下' : '已关闭声纹拦截')
        }
        vpRecordBtn.onclick = function () { void startSample() }
        vpRedoBtn.onclick = function () { void voiceprintReset(true) }
        vpSwapBtn.onclick = function () { void voiceprintReset(false) }
        var vpThresholdWrap = segmented([
          { value: 0.5, label: '宽松' }, { value: 0.55, label: '标准' }, { value: 0.62, label: '严格' },
        ], vpThreshold, '阈值', async function (value) {
          vpThreshold = value
          try { await fetchWithTimeout(api('voiceprint/config'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ threshold: value }) }, 8000) } catch (error) { /* ignore */ }
          setHint('声纹阈值：' + value)
        })
        function renderVoiceprint() {
          vpStatus.textContent = vpEnrolled ? ('已建模（' + vpSamples + ' 段）') : (vpSamples > 0 ? ('已录 ' + vpSamples + ' 段' + (vpSamples >= 3 ? '（点「建模」生成声纹）' : '，建议 3 段')) : '未注册')
          if (vpEnrollBtn) vpEnrollBtn.textContent = vpEnrolled ? '重建模' : '建模'
          if (vpNameInput.value !== vpName) vpNameInput.value = vpName
        }
        var vpRows = [
          el('div', { class: 'srow' }, [el('label', { text: '声纹' }), vpStatus]),
          el('div', { class: 'srow' }, [el('label', { text: '是谁' }), vpNameInput]),
          el('div', { class: 'srow' }, [el('label', { text: '样本' }), el('div', { class: 'btnrow', style: 'flex:1' }, [vpRecordBtn, vpRedoBtn, vpSwapBtn, vpEnrollBtn])]),
          el('div', { class: 'srow' }, [el('label', { text: '阈值' }), vpThresholdWrap]),
          el('div', { class: 'srow' }, [el('label', { text: '拦截' }), vpGateBtn]),
        ]
        renderVoiceprint()

        var sheetClose = el('button', { class: 'btn primary', text: '完成' })
        sheetClose.onclick = function () { sheet.classList.remove('open') }
        var sheetHead = el('div', { class: 'head', style: 'padding:0 0 6px' }, [el('div', { class: 'title', text: '语音助手设置' }), el('span', { class: 'spacer' }), sheetClose])
        sheet.insertBefore(sheetHead, sheet.firstChild)
        sheet.appendChild(el('div', { class: 'srow' }, [el('label', { text: '音色' }), voiceWrap]))
        sheet.appendChild(el('div', { class: 'srow' }, [el('label', { text: '语速' }), rateRange, rateValue]))
        sheet.appendChild(el('div', { class: 'srow' }, [el('label', { text: '音量' }), volRange, volValue]))
        endpointWrap = segmented([
          { value: 1200, label: '1.2s' }, { value: 2000, label: '2.0s' }, { value: 3000, label: '3.0s' },
        ], state.endpointMs, '断句', function (value) { state.endpointMs = value; persistSpeechPrefs(); renderModes(); setHint('停顿 ' + (value / 1000).toFixed(1) + ' 秒算一句') })
        sheet.appendChild(el('div', { class: 'srow' }, [el('label', { text: '断句' }), endpointWrap]))
        modeWrap = segmented([
          { value: 'summary', label: '要点' }, { value: 'full', label: '全文' },
        ], state.broadcastMode, '播报', function (value) { state.broadcastMode = value; renderModes(); persistSpeechPrefs() })
        sheet.appendChild(el('div', { class: 'srow' }, [el('label', { text: '播报' }), modeWrap]))
        inputWrap = segmented([
          { value: 'composer', label: '对话框' }, { value: 'direct', label: '直接问' },
        ], state.inputMode, '输入', function (value) { state.inputMode = value; renderModes(); persistSpeechPrefs() })
        sheet.appendChild(el('div', { class: 'srow' }, [el('label', { text: '输入' }), inputWrap]))
        var termsInput = el('textarea', { placeholder: '读音纠错：每行一条 错词=正词，例如 阿波罗=APOLLO', style: 'flex:1;min-height:46px;background:rgba(120,160,210,.1);border:1px solid rgba(120,160,210,.24);color:#dbe9ff;border-radius:8px;padding:4px 6px;font-size:12px;resize:vertical' })
        try { termsInput.value = localStorage.getItem('dsh-voice-terms') || '' } catch (error) { /* ignore */ }
        termsInput.oninput = function () {
          try { localStorage.setItem('dsh-voice-terms', termsInput.value) } catch (error) { /* ignore */ }
          loadTermFixes()
          setHint('读音纠错已更新')
        }
        sheet.appendChild(el('div', { class: 'srow' }, [el('label', { text: '纠错' }), termsInput]))
        for (var v = 0; v < vpRows.length; v += 1) sheet.appendChild(vpRows[v])


        var foot = el('div', { class: 'foot' }, [hintRow, btnRow])

        panel.appendChild(head)
        panel.appendChild(body)
        panel.appendChild(meter)
        panel.appendChild(foot)
        panel.appendChild(sheet)
        dock.appendChild(panel)
        dock.appendChild(orb)
        shadow.appendChild(dock)
        document.body.appendChild(host)
        state.mounted = true
        if (typeof ResizeObserver === 'function') {
          var saveTimer = null
          var sizeObserver = new ResizeObserver(function () {
            if (!panel.style.width && !panel.style.height) return
            if (saveTimer) clearTimeout(saveTimer)
            saveTimer = setTimeout(function () {
              try {
                localStorage.setItem('dsh-voice-panel-size', JSON.stringify({ w: panel.offsetWidth, h: panel.offsetHeight }))
              } catch (error) { /* ignore */ }
            }, 400)
          })
          sizeObserver.observe(panel)
        }
        report('mounted', { shadow: true })
        try { if (localStorage.getItem('dsh-voice-ack') === '0') state.ackEnabled = false } catch (error) { /* ignore */ }
        warmAcks()
        setInterval(followActiveSession, 2000)
        window.addEventListener('hashchange', followActiveSession)
        window.addEventListener('popstate', followActiveSession)
        document.addEventListener('click', function (event) {
          var id = sessionIdFromNode(event.target)
          if (id) adoptSession(id, 'click')
        }, true)
        installTrafficSniffer()
        void refreshSessionIndex()
        watchSessionSelection()
        setInterval(function () { void refreshSessionIndex() }, 60000)
        report('page/probe', pageProbe())
        setInterval(function () { report('page/probe', pageProbe()) }, 60000)

        var bubbles = {}

        function addBubble(kind, text) {
          var row = el('div', { class: 'row' })
          var who = el('div', { class: 'who', text: kind === 'me' ? '你' : kind === 'tip' ? '播报' : kind === 'err' ? '错误' : '助手' })
          var bubble = el('div', { class: 'bubble ' + (kind === 'me' ? 'me' : kind === 'tip' ? 'tip' : kind === 'err' ? 'err' : '') })
          bubble.textContent = text
          row.appendChild(who)
          row.appendChild(bubble)
          body.appendChild(row)
          body.scrollTop = body.scrollHeight
          return bubble
        }

        function setHint(text) { hint.textContent = text }

        function setStatus(kind) {
          headDot.className = 'dot' + (kind === 'live' ? ' on' : kind === 'busy' ? ' busy' : '')
        }

        // 回答是走 SSE 下来的：连接断了麦克风照样能识别，但答案永远不到面板，
        // 表现就是「说话有反应，播报一声不响」。所以连接状态必须摆在脸上。
        function setConn(kind, detail) {
          var label = kind === 'ok' ? '已连接' : kind === 'retry' ? '重连中' : kind === 'dead' ? '已断开' : '连接中'
          connChip.textContent = label
          connChip.className = 'conn ' + kind
          connChip.title = detail ? String(detail).slice(0, 80) : label
        }

        btnClose.onclick = function () {
          panel.classList.remove('open')
          if (sheet.classList.contains('open')) sheet.classList.remove('open')
          setHint('面板已收起')
        }
        btnGear.onclick = function () {
          sheet.classList.toggle('open')
          if (sheet.classList.contains('open')) setHint('设置改动即时生效')
        }
        orb.onclick = function () {
          panel.classList.toggle('open')
          if (panel.classList.contains('open')) {
            // Opening the panel is a user gesture: use it to heal a dead stream.
            if (sse && sse.readyState === 2) { sse = null; report('sse/reopen', {}); connect() }
            void refreshSessions(false)
          }
        }
        btnAuto.onclick = function () {
          state.autoReport = !state.autoReport
          btnAuto.textContent = '自动播报: ' + (state.autoReport ? '开' : '关')
        }
        // Hoisted above: the sheet assigns these while it is being built, so they
        // must not be re-initialised here (that would clobber the references).
        var modeWrap, inputWrap, endpointWrap

        function syncSegments() {
          var pairs = [[modeWrap, state.broadcastMode], [inputWrap, state.inputMode], [endpointWrap, state.endpointMs], [voiceWrap, state.voice]]
          for (var i = 0; i < pairs.length; i += 1) {
            var wrap = pairs[i][0]
            if (!wrap || !wrap.querySelectorAll) continue
            var want = String(pairs[i][1])
            var buttons = wrap.querySelectorAll('.btn')
            for (var b = 0; b < buttons.length; b += 1) {
              buttons[b].classList.toggle('primary', buttons[b].getAttribute('data-value') === want)
            }
          }
        }

        function renderModes() {
          btnMode.textContent = '播报: ' + (state.broadcastMode === 'summary' ? '要点' : '全文')
          btnInput.textContent = '输入: ' + (state.inputMode === 'composer' ? '对话框' : '直接问')
          btnEndpoint.textContent = '断句: ' + (state.endpointMs / 1000).toFixed(1) + 's'
          syncSegments()
        }
        try {
          var savedMode = localStorage.getItem('dsh-voice-broadcast')
          if (savedMode === 'full' || savedMode === 'summary') state.broadcastMode = savedMode
          var savedInput = localStorage.getItem('dsh-voice-input')
          if (savedInput === 'composer' || savedInput === 'direct') state.inputMode = savedInput
          var savedEndpoint = Number(localStorage.getItem('dsh-voice-endpoint'))
          if (savedEndpoint === 1200 || savedEndpoint === 2000 || savedEndpoint === 3000) state.endpointMs = savedEndpoint
          var savedRate = Number(localStorage.getItem('dsh-voice-rate'))
          if (Number.isFinite(savedRate) && savedRate >= -30 && savedRate <= 30) state.rate = savedRate
          var savedVolume = Number(localStorage.getItem('dsh-voice-volume'))
          if (Number.isFinite(savedVolume) && savedVolume >= 0.3 && savedVolume <= 1) state.volume = savedVolume
          try { if (localStorage.getItem('dsh-voice-gate') === '0') { state.voiceGate = false; vpGateBtn.textContent = '拦截: 关'; vpGateBtn.className = 'btn' } } catch (error) { /* ignore */ }
          var savedVoice = localStorage.getItem('dsh-voice-voice')
          if (savedVoice && /^(zh-CN-[A-Za-z]+Neural|stella|tide)$/.test(savedVoice)) state.voice = savedVoice
        } catch (error) { /* ignore */ }
        renderModes()
        btnMode.onclick = function () {
          state.broadcastMode = state.broadcastMode === 'summary' ? 'full' : 'summary'
          try { localStorage.setItem('dsh-voice-broadcast', state.broadcastMode) } catch (error) { /* ignore */ }
          renderModes()
          setHint(state.broadcastMode === 'summary' ? '播报只讲结论要点' : '播报按原文逐句念')
        }
        btnInput.onclick = function () {
          state.inputMode = state.inputMode === 'composer' ? 'direct' : 'composer'
          try { localStorage.setItem('dsh-voice-input', state.inputMode) } catch (error) { /* ignore */ }
          renderModes()
          setHint(state.inputMode === 'composer' ? '说的话会放进当前对话框并发送' : '说的话直接作为提问发给会话')
        }
        btnEndpoint.onclick = function () {
          state.endpointMs = state.endpointMs === 1200 ? 2000 : state.endpointMs === 2000 ? 3000 : 1200
          try { localStorage.setItem('dsh-voice-endpoint', String(state.endpointMs)) } catch (error) { /* ignore */ }
          renderModes()
          setHint('停顿超过 ' + (state.endpointMs / 1000).toFixed(1) + ' 秒才认为这句话说完')
        }
        btnSessions.onclick = function () { toggleSessions() }
        btnStop.onclick = function () { stopSpeaking(); setHint('已停止播报') }
        btnMic.onclick = function () { void toggleMic() }

        // A hung request must never leave the panel stuck in "busy", which would
        // silently swallow every later utterance.
        function fetchWithTimeout(url, options, timeoutMs) {
          var controller = new AbortController()
          var timer = setTimeout(function () { controller.abort() }, timeoutMs)
          var merged = Object.assign({}, options, { signal: controller.signal })
          return fetch(url, merged).finally(function () { clearTimeout(timer) })
        }

        // ---------- composer bridge ----------
        // Speaking should land in the conversation the user is looking at, so the
        // task keeps running there. The chat composer is the only stable seam a
        // third-party client plugin has for that.
        function findComposer() {
          var nodes = document.querySelectorAll('[contenteditable="true"], textarea')
          for (var i = 0; i < nodes.length; i += 1) {
            var node = nodes[i]
            if (host.contains(node)) continue
            var rect = node.getBoundingClientRect()
            if (rect.width < 120 || rect.height < 18) continue
            return node
          }
          return null
        }

        function insertIntoComposer(text) {
          var node = findComposer()
          if (!node) return false
          try {
            node.focus()
            if (node.isContentEditable) {
              var inserted = document.execCommand('insertText', false, text)
              if (!inserted) {
                node.textContent = text
                node.dispatchEvent(new Event('input', { bubbles: true }))
              }
            } else {
              var descriptor = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')
              descriptor.set.call(node, node.value ? node.value + ' ' + text : text)
              node.dispatchEvent(new Event('input', { bubbles: true }))
            }
            report('composer/inserted', { tag: node.tagName, editable: node.isContentEditable })
            return true
          } catch (error) {
            report('composer/insert-failed', String(error))
            return false
          }
        }

        function sendComposer() {
          var node = findComposer()
          if (!node) return false
          try {
            node.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }))
            report('composer/sent', { tag: node.tagName })
          } catch (error) {
            report('composer/send-failed', String(error))
            return false
          }
          // Some composers treat Enter as a newline. If the text is still there,
          // press the real send button instead of leaving the draft unsent.
          setTimeout(function () {
            var current = findComposer()
            if (!current) return
            var pending = current.isContentEditable ? String(current.textContent || '').trim() : String(current.value || '').trim()
            if (!pending) return
            var buttons = document.querySelectorAll('button')
            for (var i = 0; i < buttons.length; i += 1) {
              var button = buttons[i]
              if (host.contains(button)) continue
              var label = (button.getAttribute('aria-label') || '') + ' ' + (button.getAttribute('title') || '') + ' ' + (button.textContent || '')
              if (!/发送|send/i.test(label)) continue
              button.click()
              report('composer/clicked-send', { label: label.trim().slice(0, 40) })
              return
            }
            report('composer/stuck', { chars: pending.length })
          }, 700)
          return true
        }

        // ---------- audio out ----------
        // speechGen invalidates every in-flight fetch/playback on barge-in, so a
        // reply that was already downloading can never talk over the user.
        var queue = []
        var playing = null
        var speechGen = 0
        var releasePlayback = null
        var audioOut = null
        function ensureAudioOut() {
          if (!audioOut) {
            var Ctor = window.AudioContext || window.webkitAudioContext
            audioOut = new Ctor()
          }
          return audioOut
        }
        var previewSource = null
        // 官方朗读在设置里点音色就能试听；我们照做：点一下当场用那个音色念一句。
        async function previewVoice(voice) {
          try {
            var response = await fetchWithTimeout(api('tts'), {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ text: '你好，我是语音助手，这是音色试听。', rate: state.rate, voice: voice }),
            }, 25000)
            if (!response.ok) throw new Error('tts ' + response.status)
            var buffer = await response.arrayBuffer()
            var ctxOut = ensureAudioOut()
            if (ctxOut.state === 'suspended') ctxOut.resume().catch(function () {})
            var decoded = await ctxOut.decodeAudioData(buffer)
            if (previewSource) { try { previewSource.stop() } catch (error) { /* ignore */ } }
            var source = ctxOut.createBufferSource()
            source.buffer = decoded
            var gain = ctxOut.createGain()
            gain.gain.value = state.volume
            source.connect(gain)
            gain.connect(ctxOut.destination)
            previewSource = source
            source.onended = function () { if (previewSource === source) previewSource = null }
            source.start()
            report('voice/preview', { voice: voice })
          } catch (error) {
            report('voice/preview-failed', String(error && error.message ? error.message : error))
            setHint('试听失败：' + String(error && error.message ? error.message : error).slice(0, 40))
          }
        }
        function unlockAudio() {
          try {
            var ctxOut = ensureAudioOut()
            if (ctxOut.state === 'suspended') ctxOut.resume().then(function () { report('audio/unlocked', {}) }).catch(function () {})
          } catch (error) { /* ignore */ }
        }
        document.addEventListener('pointerdown', unlockAudio, { capture: true, passive: true })
        document.addEventListener('keydown', unlockAudio, { capture: true, passive: true })
        var speakingSince = 0

        function stopSpeaking() {
          armEchoGuard()
          speechGen += 1
          queue.length = 0
          if (pendingSpeech) pendingSpeech.length = 0
          if (readyAudio) {
            for (var r = 0; r < readyAudio.length; r += 1) { try { URL.revokeObjectURL(readyAudio[r]) } catch (error) { /* ignore */ } }
            readyAudio.length = 0
          }
          if (releasePlayback) {
            var release = releasePlayback
            releasePlayback = null
            try { release() } catch (error) { /* ignore */ }
          }
          if (playing) {
            try { if (typeof playing.stop === 'function') playing.stop(); else playing.pause() } catch (error) { /* ignore */ }
            playing = null
          }
          state.speaking = false
          setStatus(state.micOn ? 'live' : 'idle')
        }

        // The assistant answers in Markdown; a speech engine reads '#' and '*' aloud.
        // Strip the layout before synthesis so only prose reaches the voice.
        function toSpeechText(markdown) {
          var text = String(markdown || '')
          text = text.replace(/```[\s\S]*?```/g, ' ')
          text = text.replace(/`([^`]*)`/g, '$1')
          text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
          text = text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
          text = text.replace(/^\s{0,3}#{1,6}\s*/gm, '')
          text = text.replace(/^\s*[-*+]\s+/gm, '')
          text = text.replace(/^\s*\d+[.)]\s+/gm, '')
          text = text.replace(/^\s*>\s?/gm, '')
          text = text.replace(/^\s*\|.*\|\s*$/gm, ' ')
          text = text.replace(/\*\*([^*]+)\*\*/g, '$1')
          text = text.replace(/__([^_]+)__/g, '$1')
          text = text.replace(/\*([^*]+)\*/g, '$1')
          text = text.replace(/~~([^~]+)~~/g, '$1')
          text = text.replace(/^\s*[-:|\s]{3,}\s*$/gm, ' ')
          text = text.replace(/<[^>]+>/g, ' ')
          text = text.replace(/[#*_~|`>]/g, ' ')
          text = text.replace(/\s+/g, ' ').trim()
          return text
        }

        async function speakSummary(text) {
          var source = String(text || '').trim()
          if (!source) return
          try {
            var response = await fetch(api('summarize'), {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ text: source, limit: 140 }),
            })
            var data = await response.json()
            report('summarize/engine', { engine: (data && data.engine) || 'unknown', chars: (data && data.summary ? String(data.summary).length : 0), reason: (data && data.reason) || null, model: (data && data.model) || null })
            var summary = data && typeof data.summary === 'string' && data.summary.trim() ? data.summary.trim() : source
            speak(summary)
          } catch (error) {
            speak(source)
          }
        }

        function chunkForSpeech(text, size) {
          var chunks = []
          var rest = text
          while (rest.length > size) {
            var head = rest.slice(0, size)
            var at = Math.max(head.lastIndexOf('，'), head.lastIndexOf('、'), head.lastIndexOf('；'), head.lastIndexOf('。'))
            var cut = at > size * 0.4 ? at + 1 : size
            chunks.push(rest.slice(0, cut))
            rest = rest.slice(cut)
          }
          if (rest) chunks.push(rest)
          return chunks
        }

        // Two lanes: a prefetch lane keeps up to two synthesized clips ready while
        // the playback lane is still speaking the previous one. Serial fetch→play
        // made every sentence cost its full synthesis time.
        var pendingSpeech = []
        var readyAudio = []
        var prefetching = false
        var draining = false

        // Local grammar handled before the model sees anything: "stop", "say that
        // again", "slower" must not cost a round trip.
        var lastSpokenText = ''

        var CN_DIGITS = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10 }

        function commandNumber(raw) {
          if (/^\d+$/.test(raw)) return Number(raw)
          if (raw === '十') return 10
          if (raw.length === 2 && raw.charAt(0) === '十') return 10 + (CN_DIGITS[raw.charAt(1)] || 0)
          if (raw.length === 2 && raw.charAt(1) === '十') return (CN_DIGITS[raw.charAt(0)] || 0) * 10
          return CN_DIGITS[raw] || 0
        }

        function matchVoiceCommand(text) {
          var t = String(text || '').replace(/\s+/g, '')
          if (!t) return null
          if (/^(停|停止|别念了|别说了|闭嘴|暂停播报|安静)$/.test(t)) return 'stop'
          if (/(再说一遍|再念一遍|重复一遍|重复)$/.test(t)) return 'repeat'
          if (/^(下一个会话|下一个|下一会话)$/.test(t)) return 'nextSession'
          if (/^(上一个会话|上一个|上一会话)$/.test(t)) return 'prevSession'
          var nth = /^切到第([一二三四五六七八九十\d]+)个(会话)?$/.exec(t)
          if (nth) return 'session:' + commandNumber(nth[1])
          if (/^(关掉自动播报|关闭自动播报|别自动播报)$/.test(t)) return 'autoOff'
          if (/^(打开自动播报|开启自动播报)$/.test(t)) return 'autoOn'
          if (/^(清空|清屏|清空面板|清空对话)$/.test(t)) return 'clear'
          if (/^(自检|体检|诊断|自检报告)$/.test(t)) return 'diagnostics'
          if (/^(关掉应答|别应答|不用应答|关闭应答)$/.test(t)) return 'ackOff'
          if (/^(打开应答|开启应答|用应答)$/.test(t)) return 'ackOn'
          if (/(几个任务|多少任务|任务数量|有几个会话)/.test(t)) return 'taskCount'
          if (/(慢一点|慢点|说慢些|讲慢点)$/.test(t)) return 'slower'
          if (/(快一点|快点|说快点)$/.test(t)) return 'faster'
          if (/(大点声|声音大点|大声点)$/.test(t)) return 'louder'
          if (/(小点声|声音小点|轻一点)$/.test(t)) return 'quieter'
          return null
        }

        function sessionRows() { return taskCard ? taskCard.querySelectorAll('.item') : [] }

        async function ensureSessions() {
          if (sessionRows().length) return true
          await refreshSessions(true)
          return sessionRows().length > 0
        }

        async function selectSessionByIndex(index) {
          if (!(await ensureSessions())) { setHint('还没有任务可切'); return }
          var rows = sessionRows()
          if (index < 0 || index >= rows.length) { setHint('只有 ' + rows.length + ' 个会话'); return }
          rows[index].click()
        }

        async function stepSession(delta) {
          if (!(await ensureSessions())) { setHint('还没有任务可切'); return }
          var rows = sessionRows()
          var current = -1
          for (var i = 0; i < rows.length; i += 1) {
            if (rows[i].getAttribute('data-session') === state.sessionId) current = i
          }
          var next = current < 0 ? 0 : (current + delta + rows.length) % rows.length
          rows[next].click()
        }

        // 我一直看不到你那边的真实状态（降噪到底开没开、连接是几号状态），
        // 说一句「自检」就把客户端 + 宿主的要点汇总成一段，同时复制到剪贴板。
        async function runDiagnostics() {
          var track = mediaStream && mediaStream.getAudioTracks ? mediaStream.getAudioTracks()[0] : null
          var settings = track && track.getSettings ? track.getSettings() : {}
          var sseState = sse ? sse.readyState : -1
          var noise = settings.noiseSuppression === undefined ? null : Boolean(settings.noiseSuppression)
          var echo = settings.echoCancellation === undefined ? null : Boolean(settings.echoCancellation)
          var host = null
          try { host = await (await fetchWithTimeout(api('diagnostics'), {}, 8000)).json() } catch (error) { host = null }
          var lines = [
            '连接 ' + (sseState === 1 ? '已连' : sseState === 0 ? '连接中' : '断开'),
            '麦克风 ' + (state.micOn ? '开' : '关') + ' / 音频 ' + (audioCtx ? audioCtx.state : '未建'),
            '降噪 ' + (noise === null ? '未知' : noise ? '开' : '关') + ' / 回声消除 ' + (echo === null ? '未知' : echo ? '开' : '关'),
            '音色 ' + state.voice + ' / 语速 ' + state.rate + '% / 模式 ' + state.broadcastMode,
            host && host.ttsOrder ? '合成顺序 ' + host.ttsOrder.join('>') : '宿主未响应',
            host && host.voiceprint ? '声纹 阈值' + host.voiceprint.threshold + ' 样本' + host.voiceprint.samples + ' 就绪' + (host.voiceprint.ready ? '是' : '否') : '',
            host && host.asr ? ('识别 ' + (host.asr.available ? (host.asr.engine === 'local-sensevoice' ? '本地 SenseVoice（模型 ' + (host.asr.model || '未知') + '）' : '云端（' + (host.asr.provider || '默认') + '）') : '官方语音输入未启用')) + (host.asr.hint ? ' — ' + host.asr.hint : '') : '',
            host && host.python ? (host.python.ok ? 'Python 依赖 齐全' : ('Python 缺失 ' + (host.python.missing || []).join('、') + (host.python.installing ? '（安装中）' : ''))) : '',
          ].filter(function (row) { return row })
          var text = lines.join(' | ')
          addBubble('tip', '自检：' + text)
          try { if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(text) } catch (error) { /* 剪贴板不可用不影响 */ }
          report('diagnostics', { sse: sseState, mic: state.micOn, echo: echo, noise: noise })
          speak('自检完成，明细在面板里')
        }

        function clearBubbles() {
          while (body.firstChild) body.removeChild(body.firstChild)
          currentAssistant = null
          bubbles = {}
        }

        function setAutoReport(on) {
          state.autoReport = on
          btnAuto.textContent = '自动播报: ' + (on ? '开' : '关')
          try { localStorage.setItem('dsh-voice-auto-report', on ? '1' : '0') } catch (error) { /* ignore */ }
        }

        function runVoiceCommand(cmd) {
          if (cmd === 'stop') { stopSpeaking(); setHint('已停止播报') }
          if (cmd === 'nextSession') { void stepSession(1); return }
          if (cmd === 'prevSession') { void stepSession(-1); return }
          if (cmd.indexOf('session:') === 0) { void selectSessionByIndex(Number(cmd.slice(8)) - 1); return }
          if (cmd === 'autoOff') { setAutoReport(false); setHint('自动播报已关闭'); return }
          if (cmd === 'autoOn') { setAutoReport(true); setHint('自动播报已打开'); return }
          if (cmd === 'clear') { clearBubbles(); setHint('面板已清空'); return }
          if (cmd === 'diagnostics') { void runDiagnostics(); return }
          if (cmd === 'taskCount') {
            var rows = sessionRows()
            var running = 0
            for (var i = 0; i < rows.length; i += 1) {
              var tag = rows[i].querySelector('.tag')
              if (tag && tag.textContent === '运行中') running += 1
            }
            setHint(rows.length ? '共 ' + rows.length + ' 个会话，' + running + ' 个在跑' : '还没有任务列表')
            if (rows.length) speak('共 ' + rows.length + ' 个会话，' + running + ' 个正在运行')
            return
          }
          if (cmd === 'repeat') {
            if (lastSpokenText) { speak(lastSpokenText); setHint('重念上一段') }
            else setHint('还没有可以重念的内容')
          }
          if (cmd === 'slower') { state.rate = Math.max(-30, state.rate - 15); persistSpeechPrefs(); setHint('语速 ' + state.rate + '%') }
          if (cmd === 'faster') { state.rate = Math.min(30, state.rate + 15); persistSpeechPrefs(); setHint('语速 +' + state.rate + '%') }
          if (cmd === 'louder') { state.volume = Math.min(1, Math.round((state.volume + 0.2) * 10) / 10); persistSpeechPrefs(); setHint('音量 ' + Math.round(state.volume * 100) + '%') }
          if (cmd === 'quieter') { state.volume = Math.max(0.3, Math.round((state.volume - 0.2) * 10) / 10); persistSpeechPrefs(); setHint('音量 ' + Math.round(state.volume * 100) + '%') }
        }

        function persistSpeechPrefs() {
          try {
            localStorage.setItem('dsh-voice-rate', String(state.rate))
            localStorage.setItem('dsh-voice-volume', String(state.volume))
            localStorage.setItem('dsh-voice-voice', String(state.voice))
            localStorage.setItem('dsh-voice-ack', state.ackEnabled === false ? '0' : '1')
          } catch (error) { /* ignore */ }
        }

        // 播报先说一句「<称呼>这边：」，否则多个任务的播报混在一起听不出是谁。
        
        var labelCache = {}
        var speechPrefix = ''

        function shortTitleClient(title) {
          var cleaned = String(title || '').replace(/[（(][^)）]*[)）]/g, ' ').replace(/\s+/g, '')
          if (!cleaned) return ''
          var pick = cleaned.replace(/^(DSH|dsh)/, '')
          pick = pick.split(/与|和|的/)[0]
          pick = pick.split(/BUG|bug|排查|优化|修复|开发/)[0]
          if (!pick) pick = cleaned
          var upper = pick.match(/[A-Z][A-Z0-9]{2,}/g) || []
          var mark = null
          for (var i = 0; i < upper.length; i += 1) if (upper[i] !== 'DSH') { mark = upper[i]; break }
          if (mark) return mark
          return pick.length > 8 ? pick.slice(0, 8) : pick
        }

        function ensureLabel(title) {
          if (!title || labelCache[title]) return
          labelCache[title] = shortTitleClient(title)
          fetchWithTimeout(api('label'), {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ title: title }),
          }, 8000).then(function (response) { return response.json() }).then(function (data) {
            if (data && typeof data.label === 'string' && data.label.trim()) labelCache[title] = data.label.trim().slice(0, 10)
          }).catch(function () { /* 本地兜底已经写进去了 */ })
        }

        function speak(text) {
          var clean = toSpeechText(text)
          // 表格和代码会被清洗成空串。以前这种情况一句话都不念，用户只看到文字气泡，
          // 听感就是「播报一会儿有一会儿没有」。至少给一句提示，别静默。
          if (!clean) {
            if (String(text || '').trim().length < 40) return
            clean = '这一条主要是表格或代码，看面板'
          }
          if (speechPrefix) { clean = speechPrefix + clean; speechPrefix = '' }
          lastSpokenText = clean
          spokeSinceSend = true
          report('speak/queued', { chars: clean.length, mode: state.broadcastMode })
          var parts = chunkForSpeech(clean, 280)
          for (var p = 0; p < parts.length; p += 1) pendingSpeech.push(parts[p])
          if (!state.speaking) {
            state.speaking = true
            speakingSince = Date.now()
            setStatus('busy')
          }
          void prefetch(speechGen)
          void drain(speechGen)
        }

        function finishSpeech(gen) {
          if (gen !== speechGen) return
          armEchoGuard()
          // A sentence can land in the same tick the queue empties. Clearing the queue
          // here used to throw that sentence away — the user heard a turn answer
          // sometimes and not other times, depending on where that race fell.
          if (pendingSpeech.length > 0 || readyAudio.length > 0) {
            void prefetch(gen)
            void drain(gen)
            return
          }
          pendingSpeech.length = 0
          for (var i = 0; i < readyAudio.length; i += 1) { try { URL.revokeObjectURL(readyAudio[i]) } catch (error) { /* ignore */ } }
          readyAudio.length = 0
          playing = null
          state.speaking = false
          playbackCooldownUntil = Date.now() + 350
          setStatus(state.micOn ? 'live' : 'idle')
          if (state.micOn) setHint('我在听，直接接着说')
        }

        // 合成失败一次就整句丢掉，是「播报漏念」最难看的一种。这里退一步：
        // 同一句重试一次，还不行就把文本砍到 120 字再试——截短几乎不会再失败。
        async function ttsBlob(text) {
          var current = text
          for (var attempt = 1; ; attempt += 1) {
            try {
              var response = await fetchWithTimeout(api('tts'), {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ text: current, rate: state.rate, voice: state.voice }),
              }, 25000)
              if (!response.ok) throw new Error('tts ' + response.status)
              return await response.blob()
            } catch (error) {
              if (attempt >= 2) throw error
              report('tts/retry', { chars: current.length, message: String(error && error.message ? error.message : error) })
              if (current.length > 120) current = current.slice(0, 120)
            }
          }
        }

        async function prefetch(gen) {
          if (prefetching) return
          prefetching = true
          try {
            // 播第 1 句时就把第 2、3 句合成好：Edge 单句 1.8 秒，缓冲两段能把句间空档压掉一半。
            while (gen === speechGen && pendingSpeech.length > 0 && readyAudio.length < 2) {
              var text = pendingSpeech.shift()
              var blob = await ttsBlob(text)
              if (gen !== speechGen) return
              readyAudio.push(URL.createObjectURL(blob))
            }
          } catch (error) {
            if (gen === speechGen) {
              report('tts/failed', { message: String(error && error.message ? error.message : error) })
              addBubble('err', '这句没合成出来：' + String(error && error.message ? error.message : error))
            }
          } finally {
            prefetching = false
          }
        }

        async function drain(gen) {
          if (draining) return
          draining = true
          try {
            while (gen === speechGen) {
              if (readyAudio.length === 0) {
                if (pendingSpeech.length === 0) break
                void prefetch(gen)
                await new Promise(function (resolve) { setTimeout(resolve, 60) })
                continue
              }
              var url = readyAudio.shift()
              void prefetch(gen)
              await new Promise(function (resolve) {
                var settled = false
                var done = function () {
                  if (settled) return
                  settled = true
                  URL.revokeObjectURL(url)
                  if (releasePlayback === done) releasePlayback = null
                  resolve()
                }
                var ctxOut = ensureAudioOut()
                if (ctxOut.state === 'suspended') {
                  report('audio/suspended', {})
                  ctxOut.resume().catch(function () {})
                }
                fetch(url)
                  .then(function (response) { return response.arrayBuffer() })
                  .then(function (buffer) { return ctxOut.decodeAudioData(buffer) })
                  .then(function (decoded) {
                    var source = ctxOut.createBufferSource()
                    source.buffer = decoded
                    var gain = ctxOut.createGain()
                    gain.gain.value = state.volume
                    source.connect(gain)
                    gain.connect(ctxOut.destination)
                    playing = source
                    releasePlayback = done
                    source.onended = done
                    source.start()
                    // A buffer source that never reports ended (suspended context in a
                    // hidden window) must not block every later sentence.
                    setTimeout(done, Math.max(1500, (decoded.duration || 0) * 1000 + 1200))
                  })
                  .catch(function (error) {
                    report('tts/play-blocked', String(error))
                    setHint('播放被拦或解码失败：点一下面板再试')
                    done()
                  })
              })
              if (gen !== speechGen) break
            }
          } finally {
            draining = false
            finishSpeech(gen)
          }
        }

        // ---------- streaming ----------
        var sse = null
        var lastSseAt = Date.now()
        var lastDataAt = Date.now()
        var sseWatch = null
        var sentenceBuffer = ''
        var currentAssistant = null
        var turnText = ''
        var lastSendAt = 0
        var targetGotDelta = false
        var spokeSinceSend = false
        var silentTimer = null
        var deltaSeen = 0
        var deltaSkipped = 0
        var turnTimer = null
        var turnSpokenAt = 0
        var lastTurnSignature = ''

        function alreadySpoken(text) {
          return Boolean(lastTurnSignature) && String(text || '').slice(0, 40) === lastTurnSignature
        }

        function endOfTurn(reason) {
          if (turnTimer) { clearTimeout(turnTimer); turnTimer = null }
          var text = (sentenceBuffer + turnText).trim()
          if (!text) return
          // The host's report already spoke this exact turn.
          if (alreadySpoken(text)) { sentenceBuffer = ''; turnText = ''; return }
          lastTurnSignature = text.slice(0, 40)
          report('turn/end', { reason: reason, mode: state.broadcastMode, chars: text.length })
          turnSpokenAt = Date.now()
          if (state.broadcastMode === 'summary') {
            void speakSummary(text)
          } else {
            var tail = splitSentences(true)
            for (var t = 0; t < tail.length; t += 1) void speak(tail[t])
          }
          sentenceBuffer = ''
          turnText = ''
        }

        function splitSentences(force) {
          var pieces = []
          var text = sentenceBuffer
          var last = 0
          for (var i = 0; i < text.length; i += 1) {
            var ch = text[i]
            if ('。！？!?\n'.indexOf(ch) >= 0) {
              var piece = text.slice(last, i + 1).trim()
              if (piece) pieces.push(piece)
              last = i + 1
            }
          }
          if (force && last < text.length) {
            var rest = text.slice(last).trim()
            if (rest) pieces.push(rest)
            last = text.length
          }
          sentenceBuffer = text.slice(last)
          if (sentenceBuffer.length > 120) {
            pieces.push(sentenceBuffer.slice(0, 120))
            sentenceBuffer = sentenceBuffer.slice(120)
          }
          return pieces
        }

        function connect() {
          if (state.disposed) return
          if (sse && sse.readyState !== 2) return
          sse = new EventSource(api('stream'))
          lastSseAt = Date.now()
          lastDataAt = Date.now()
          setConn('connecting')
          report('sse/open', { at: Date.now() })
          sse.onopen = function () { lastSseAt = Date.now(); setConn('ok') }
          // A half-open socket looks OPEN forever: no error fires, no message arrives,
          // and the panel goes silent while the mic still works. The host pings every
          // 15s, so a 45s gap means this connection is dead even if it claims otherwise.
          if (!sseWatch) {
            sseWatch = setInterval(function () {
              if (state.disposed) { clearInterval(sseWatch); sseWatch = null; return }
              var gap = Date.now() - lastSseAt
              var dataGap = Date.now() - lastDataAt
              var closed = !sse || sse.readyState === 2
              // 只收到 ping 不代表这条流还通：半开的连接能收心跳却收不到 delta，
              // 所以除了「多久没消息」还要看「多久没有业务消息」，二者任一超时都重连。
              if (!closed && gap < 45000 && dataGap < 180000) return
              report(closed ? 'sse/dead' : 'sse/stale', { readyState: sse ? sse.readyState : -1, gap: gap, dataGap: dataGap })
              setConn(closed ? 'dead' : 'retry', Math.round(gap / 1000) + ' 秒没有消息')
              if (sse) { try { sse.close() } catch (error) { /* ignore */ } }
              sse = null
              lastSseAt = Date.now()
              connect()
            }, 10000)
          }
          sse.onmessage = function (event) {
            lastSseAt = Date.now()
            var data
            try { data = JSON.parse(event.data) } catch (error) { return }
            if (data.type === 'delta' || data.type === 'report' || data.type === 'hello') lastDataAt = Date.now()
            if (data.type === 'delta') {
              deltaSeen += 1
              // Right after a send, the first delta belongs to this turn. Adopting it
              // is what keeps a stale or mismatched target from silencing the answer.
              if (!targetGotDelta && Date.now() - lastSendAt < 30000 && data.sessionId !== state.sessionId) {
                report('sse/adopt-send', { from: state.sessionId, to: data.sessionId })
                state.sessionId = data.sessionId
                state.adoptNextDelta = false
              }
              if (data.sessionId === state.sessionId) targetGotDelta = true
              if (state.adoptNextDelta || !state.sessionId) {
                if (data.sessionId !== state.sessionId) report('sse/adopt', { from: state.sessionId, to: data.sessionId })
                state.sessionId = data.sessionId
                state.adoptNextDelta = false
              }
              if (data.sessionId !== state.sessionId) {
                deltaSkipped += 1
                if (deltaSkipped <= 3 && Date.now() - lastSendAt < 30000) {
                  report('sse/skipped-post-send', { want: state.sessionId, got: data.sessionId, skipped: deltaSkipped })
                } else if (deltaSeen % 10 === 0) {
                  report('sse/deltas', { seen: deltaSeen, accepted: deltaSeen - deltaSkipped, lastSession: data.sessionId })
                }
                return
              }
              if (deltaSeen % 20 === 0) report('sse/deltas', { seen: deltaSeen, accepted: deltaSeen - deltaSkipped, lastSession: data.sessionId })
              if (!currentAssistant) currentAssistant = addBubble('assistant', '')
              currentAssistant.textContent += data.text
              body.scrollTop = body.scrollHeight
              sentenceBuffer += data.text
              if (turnTimer) clearTimeout(turnTimer)
              // The host's running→idle event is the primary end-of-turn signal; a
              // silent stream is a second, independent one. Without it a missing
              // status event means the answer is never spoken at all.
              turnTimer = setTimeout(function () { endOfTurn('idle-stream') }, 2500)
              if (state.broadcastMode === 'full') {
                var ready = splitSentences(false)
                for (var i = 0; i < ready.length; i += 1) void speak(ready[i])
              }
            } else if (data.type === 'report') {
              if (!state.autoReport) return
              var label = data.title || '会话'
              ensureLabel(data.title)
              speechPrefix = labelCache[data.title] ? labelCache[data.title] + '这边：' : ''
              addBubble('tip', label + '：' + data.text)
              if (turnTimer) { clearTimeout(turnTimer); turnTimer = null }
              // The stream already ended and spoke this exact text; do not replay it.
              if (alreadySpoken(data.text)) { sentenceBuffer = ''; return }
              turnSpokenAt = Date.now()
              lastTurnSignature = String(data.text || '').slice(0, 40)
              if (state.broadcastMode === 'summary') {
                void speakSummary(data.text)
              } else if (!data.sessionId || data.sessionId === state.sessionId) {
                // The streamed tail may not end with punctuation; without this the
                // last sentence of an answer is never spoken.
                var tail = splitSentences(true)
                for (var t = 0; t < tail.length; t += 1) void speak(tail[t])
              }
            }
          }
          sse.onerror = function () {
            // Do NOT close: the browser retries an EventSource on its own, and that
            // retry is not throttled the way our own setTimeout is in a hidden window.
            var code = sse ? sse.readyState : -1
            setConn(code === 2 ? 'dead' : 'retry')
            report('sse/error', { readyState: code })
          }
        }

        // ---------- mic + VAD ----------
        var mediaStream = null
        var audioCtx = null
        var processor = null
        var sourceNode = null
        var frames = []
        var preRoll = []
        var speaking = false
        var MAX_UTTERANCE_MS = 60000
        // 播放时麦克风总会收到自己的声音。把「播报期间听到的最大电平」记下来，
        // 播完 3 秒内把这个电平当作新的门限，避免用扬声器的回声开一句假话。
        var echoPeak = 0
        var echoFloor = 0
        var echoGuardUntil = 0

        function armEchoGuard() {
          if (echoPeak > 0) {
            // 真机日志：播放时麦克风收到 peak=0.577，按 1.25 倍算出门限 0.722 ——
            // 那比人说话（0.02–0.12）高一个数量级，3 秒内你说什么都进不来。
            // 所以封顶 0.28，并把窗口压到 2 秒：宁可漏一点点回声，也不能把人声全挡住。
            echoFloor = Math.min(Math.max(echoPeak * 1.25, 0.010), 0.28)
            echoGuardUntil = Date.now() + 2000
            report('echo/guard', { peak: Math.round(echoPeak * 1000) / 1000, floor: Math.round(echoFloor * 1000) / 1000 })
          }
          echoPeak = 0
        }
        var silenceMs = 0
        var voicedMs = 0
        var noiseFloor = 0.008
        var lastPeak = 0
        var lastThreshold = 0
        var heartbeat = null
        var lastFrameAt = 0
        var playbackCooldownUntil = 0
        var bargeFrames = 0
        var sampleMode = false
        var sampleFrames = []
        var sampleMs = 0
        var SAMPLE_MS = 3000

        function rms(samples) {
          var sum = 0
          for (var i = 0; i < samples.length; i += 1) sum += samples[i] * samples[i]
          return Math.sqrt(sum / samples.length)
        }

        async function openMicrophone() {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            var unsupported = new Error('浏览器不支持麦克风')
            unsupported.name = 'UnsupportedError'
            throw unsupported
          }
          var attempts = [
            { audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } },
            { audio: { echoCancellation: true, noiseSuppression: true } },
            { audio: true },
          ]
          var lastError = null
          for (var i = 0; i < attempts.length; i += 1) {
            try {
              report('mic/attempt', { index: i })
              return await navigator.mediaDevices.getUserMedia(attempts[i])
            } catch (error) {
              lastError = error
              report('mic/attempt-failed', { index: i, name: error && error.name, message: error && error.message })
              if (error && (error.name === 'NotAllowedError' || error.name === 'SecurityError')) break
            }
          }
          throw lastError
        }

        function describeMicError(error) {
          var name = error && error.name
          if (name === 'NotAllowedError' || name === 'SecurityError') return '麦克风权限被拒。打开 系统设置 → 隐私和安全性 → 麦克风，允许「DeepSeek Harness」，再点一次'
          if (name === 'NotFoundError') return '没找到麦克风设备。确认麦克风已接好，或在声音设置里启用'
          if (name === 'NotReadableError' || name === 'TrackStartError') return '麦克风被别的程序占用。关掉会议/录音软件后再试'
          if (name === 'OverconstrainedError') return '这个麦克风不支持选定的采样参数，已自动降级仍失败'
          if (name === 'UnsupportedError') return '当前页面没有麦克风接口（需要 127.0.0.1 这类安全上下文）'
          return (error && error.message) || String(error)
        }

        async function startMic() {
          report('mic/requesting', { secure: window.isSecureContext, origin: location.origin })
          mediaStream = await openMicrophone()
          report('mic/granted', { tracks: mediaStream.getAudioTracks().length, label: mediaStream.getAudioTracks()[0] && mediaStream.getAudioTracks()[0].label })
          try {
            audioCtx = new AudioContext({ sampleRate: 48000 })
          } catch (error) {
            report('mic/context-fallback', { name: error && error.name, message: error && error.message })
            audioCtx = new AudioContext()
          }
          if (audioCtx.state === 'suspended') { try { await audioCtx.resume() } catch (error) { /* ignore */ } }
          report('mic/context', { state: audioCtx.state, rate: audioCtx.sampleRate })
          sourceNode = audioCtx.createMediaStreamSource(mediaStream)
          processor = audioCtx.createScriptProcessor(2048, 1, 1)
          var processErrorReported = false
          processor.onaudioprocess = function (event) {
            try {
              handleAudioFrame(event)
            } catch (error) {
              if (!processErrorReported) {
                processErrorReported = true
                report('mic/frame-failed', (error && error.stack) || error)
              }
            }
          }
          var handleAudioFrame = function (event) {
            var samples = event.inputBuffer.getChannelData(0)
            var level = rms(samples)
            meterFill.style.width = Math.min(100, Math.round(level * 400)) + '%'
            var threshold = Math.max(0.010, noiseFloor * 2.2)
            if (state.speaking && level > echoPeak) echoPeak = level
            if (Date.now() < echoGuardUntil && echoFloor > threshold) threshold = echoFloor
            lastThreshold = threshold
            if (level > lastPeak) lastPeak = level
            var frameMs = (samples.length / audioCtx.sampleRate) * 1000
            lastFrameAt = Date.now()
            if (sampleMode) {
              sampleFrames.push(new Float32Array(samples))
              sampleMs += frameMs
              meterFill.style.width = Math.min(100, Math.round(level * 400)) + '%'
              if (sampleMs >= SAMPLE_MS) finishSample(audioCtx.sampleRate)
              return
            }
            // While the assistant speaks, the microphone hears the speakers. Training
            // the noise floor on that audio raises the trigger above the user's voice,
            // which is exactly how a live mic starts looking dead after one answer.
            // An abandoned playback must not silence the microphone forever.
            if (state.speaking && speakingSince && Date.now() - speakingSince > 90000) {
              report('speak/stuck-reset', { sinceMs: Date.now() - speakingSince })
              state.speaking = false
              speakingSince = 0
              playbackCooldownUntil = 0
              setStatus('live')
            }
            if (state.speaking || Date.now() < playbackCooldownUntil) {
              frames = []
              preRoll = []
              speaking = false
              voicedMs = 0
              silenceMs = 0
              // Speaker leakage sits well below a voice held close to the mic, so a
              // barge-in must be loud AND sustained; otherwise the assistant stops
              // itself mid-sentence.
              var bargeLevel = Math.max(threshold * 4, 0.12)
              if (state.speaking && level >= bargeLevel) {
                bargeFrames += 1
                if (bargeFrames >= 5) { bargeFrames = 0; stopSpeaking(); report('speak/barge-in', { level: level }) }
              } else { bargeFrames = 0 }
              return
            }
            bargeFrames = 0
            if (level < threshold && !speaking) {
              noiseFloor = Math.min(Math.max(noiseFloor * 0.95 + level * 0.05, 0.004), 0.02)
            }
            if (level >= threshold) {
              if (!speaking && state.speaking) stopSpeaking()
              if (!speaking) {
                // Pre-roll keeps the frames just before the trigger so the first
                // syllable is not clipped by the threshold crossing.
                frames = preRoll.slice()
                preRoll = []
              }
              speaking = true
              silenceMs = 0
              voicedMs += frameMs
            } else if (speaking) {
              silenceMs += frameMs
            } else {
              preRoll.push(new Float32Array(samples))
              if (preRoll.length > 6) preRoll.shift()
            }
            if (speaking) frames.push(new Float32Array(samples))
            var tooLong = voicedMs > MAX_UTTERANCE_MS
            if (speaking && (silenceMs > state.endpointMs || tooLong)) {
              speaking = false
              var duration = voicedMs
              voicedMs = 0
              silenceMs = 0
              var captured = frames
              frames = []
              preRoll = []
              if (duration > 260) void finishUtterance(captured, audioCtx.sampleRate)
            }
          }
          sourceNode.connect(processor)
          processor.connect(audioCtx.destination)
          if (audioCtx) {
            audioCtx.onstatechange = function () {
              report('mic/state', { state: audioCtx && audioCtx.state })
              if (audioCtx && audioCtx.state === 'suspended') { audioCtx.resume().catch(function () {}) }
            }
          }
          if (heartbeat) clearInterval(heartbeat)
          heartbeat = setInterval(function () {
            if (!state.micOn) { if (heartbeat) clearInterval(heartbeat); heartbeat = null; return }
            report('mic/level', { peak: Math.round(lastPeak * 1000) / 1000, threshold: Math.round(lastThreshold * 1000) / 1000 })
            lastPeak = 0
            if (lastFrameAt && Date.now() - lastFrameAt > 5000) {
              report('mic/stalled', { sinceMs: Date.now() - lastFrameAt })
              if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(function () {})
            }
          }, 3000)
          state.micOn = true
          orb.classList.add('live')
          btnMic.textContent = '暂停对话'
          setHint('我在听，直接说话即可')
          setStatus('live')
        }

        function stopMic() {
          state.micOn = false
          orb.classList.remove('live')
          btnMic.textContent = '开始对话'
          setHint('已暂停')
          setStatus('idle')
          if (processor) { try { processor.disconnect() } catch (error) { /* ignore */ } }
          if (sourceNode) { try { sourceNode.disconnect() } catch (error) { /* ignore */ } }
          if (mediaStream) { mediaStream.getTracks().forEach(function (track) { track.stop() }) }
          if (audioCtx) { try { audioCtx.close() } catch (error) { /* ignore */ } }
          processor = null; sourceNode = null; mediaStream = null; audioCtx = null
          frames = []
          preRoll = []
          speaking = false
          silenceMs = 0
          voicedMs = 0
          lastPeak = 0
          if (heartbeat) { clearInterval(heartbeat); heartbeat = null }
          meterFill.style.width = '0'
        }

        async function toggleMic() {
          if (state.micOn) {
            try { localStorage.setItem('dsh-voice-mic', '0') } catch (error) { /* ignore */ }
            // 暂停对话只停麦克风：播报要照常继续，这样可以关麦专心听别的会话的进展。
            // 要连播报一起停，用语音「停」或「自动播报: 关」，两条是分开的开关。
            stopMic()
            return
          }
          try {
            await startMic()
            try { localStorage.setItem('dsh-voice-mic', '1') } catch (error) { /* ignore */ }
            connect()
          } catch (error) {
            report('mic/failed', { name: error && error.name, message: error && error.message })
            addBubble('err', '麦克风不可用：' + describeMicError(error))
            setHint('麦克风启动失败')
          }
        }

        function armSilentWatch() {
          spokeSinceSend = false
          lastSendAt = Date.now()
          targetGotDelta = false
          if (silentTimer) clearTimeout(silentTimer)
          silentTimer = setTimeout(function () {
            if (spokeSinceSend) return
            report('turn/silent', { at: Date.now(), sessionId: state.sessionId, mode: state.inputMode })
          }, 90000)
        }

        async function checkVoiceprintVoice(wav) {
          try {
            var response = await fetchWithTimeout(api('voiceprint/verify'), {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ wavBase64: toBase64(wav) }),
            }, 12000)
            if (!response.ok) return null
            return await response.json()
          } catch (error) {
            report('voiceprint/verify-error', String(error))
            return null
          }
        }

        async function finishSample(rate) {
          sampleMode = false
          setRecordingUi(false)
          var captured = sampleFrames
          sampleFrames = []
          sampleMs = 0
          var total = 0
          for (var i = 0; i < captured.length; i += 1) total += captured[i].length
          var merged = new Float32Array(total)
          var offset = 0
          for (i = 0; i < captured.length; i += 1) { merged.set(captured[i], offset); offset += captured[i].length }
          if (total === 0) { setHint('没采到声音，再试一次'); renderVoiceprint(); return }
          report('voiceprint/captured', { frames: captured.length, rate: rate })
          try {
            var wav = encodeWav(resample(merged, rate, 16000), 16000)
            var response = await fetchWithTimeout(api('voiceprint/sample'), {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ wavBase64: toBase64(wav) }),
            }, 20000)
            var data = await response.json()
            if (!response.ok) throw new Error(data.error || ('enroll ' + response.status))
            vpSamples = data.samples || 0
            renderVoiceprint()
            setHint(vpSamples < 3 ? '已录 ' + vpSamples + ' 段，再说一句' : '已录满 3 段，点「建模」')
          } catch (error) {
            var message = String(error && error.message ? error.message : error)
            vpStatus.textContent = '保存失败：' + message.slice(0, 40)
            addBubble('err', '声纹样本保存失败：' + message)
          }
        }

        var sampleTimer = null

        function setRecordingUi(active) {
          if (!vpRecordBtn) return
          vpRecordBtn.disabled = active
          vpRecordBtn.textContent = active ? '录音中…' : '录一句'
          if (!active && sampleTimer) { clearInterval(sampleTimer); sampleTimer = null }
        }

        async function startSample() {
          if (sampleMode) { setHint('正在录，请说话'); return }
          if (!state.micOn) {
            try { await startMic() } catch (error) {
              vpStatus.textContent = '麦克风不可用'
              addBubble('err', '麦克风不可用：' + describeMicError(error))
              setHint('麦克风启动失败')
              return
            }
          }
          sampleFrames = []
          sampleMs = 0
          sampleMode = true
          setRecordingUi(true)
          vpStatus.textContent = '录音中 3…'
          setHint('请说话（3 秒）…')
          if (sampleTimer) clearInterval(sampleTimer)
          sampleTimer = setInterval(function () {
            if (!sampleMode) { clearInterval(sampleTimer); sampleTimer = null; return }
            var left = Math.max(0, Math.ceil((SAMPLE_MS - sampleMs) / 1000))
            vpStatus.textContent = '录音中 ' + left + '…'
          }, 200)
        }

        async function voiceprintReset(keepName) {
          try {
            var response = await fetchWithTimeout(api('voiceprint/reset'), {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ keepName: keepName }),
            }, 15000)
            var data = await response.json()
            vpSamples = data.samples || 0
            if (data.profile && data.profile.name) vpName = data.profile.name
            renderVoiceprint()
            setHint(keepName ? '已清空，重新录 3 段' : '已换人，重新录 3 段')
          } catch (error) {
            addBubble('err', '清空失败：' + String(error && error.message ? error.message : error))
          }
        }

        async function loadVoiceprint() {
          try {
            var response = await fetchWithTimeout(api('voiceprint'), { method: 'GET' }, 8000)
            var data = await response.json()
            if (data.profile) {
              if (typeof data.profile.name === 'string') vpName = data.profile.name
              if (Number.isFinite(data.profile.threshold)) vpThreshold = data.profile.threshold
            }
            vpSamples = data.samples || 0
            vpEnrolled = Boolean(data.enrolled)
            renderVoiceprint()
          } catch (error) { /* voiceprint is optional */ }
        }

        async function voiceprintEnroll() {
          if (vpSamples < 3) { setHint('先录满 3 段再建模'); return }
          setHint('正在建模…')
          try {
            var response = await fetchWithTimeout(api('voiceprint/enroll'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }, 35000)
            var data = await response.json()
            if (!response.ok) throw new Error(data.error || ('enroll ' + response.status))
            vpEnrolled = true
            renderVoiceprint()
            setHint('建模完成：' + data.dim + ' 维，' + data.samples + ' 段')
          } catch (error) {
            addBubble('err', '建模失败：' + String(error && error.message ? error.message : error))
          }
        }

        // 识别器对专有名词/生造词很弱。纠错表由用户在设置里自己填（每行「错词=正词」），
        // 存在 localStorage；默认是空的，不内置任何人的项目名。
        var TERM_FIXES = []
        var HOST_TERMS = []

        function loadHostTerms() {
          fetchWithTimeout(api('terms'), {}, 8000).then(function (r) { return r.json() }).then(function (data) {
            var rows = (data && data.terms) || []
            var out = []
            for (var i = 0; i < rows.length; i += 1) {
              try { out.push([new RegExp(rows[i][0], rows[i][2] || 'gi'), String(rows[i][1])]) } catch (error) { /* skip bad rule */ }
            }
            HOST_TERMS = out
          }).catch(function () { /* 本机纠错表可选 */ })
        }

        function parseTermLines(raw) {
          var out = []
          var lines = String(raw || '').split(/\r?\n/)
          for (var i = 0; i < lines.length; i += 1) {
            var line = lines[i].trim()
            if (!line) continue
            var at = line.indexOf('=')
            if (at <= 0) continue
            var from = line.slice(0, at).trim()
            var to = line.slice(at + 1).trim()
            if (from && to) out.push([from, to])
          }
          return out
        }

        function loadTermFixes() {
          try { TERM_FIXES = parseTermLines(localStorage.getItem('dsh-voice-terms') || '') } catch (error) { TERM_FIXES = [] }
        }

        function applyTermFixes(text) {
          var out = String(text || '')
          for (var i = 0; i < HOST_TERMS.length; i += 1) out = out.replace(HOST_TERMS[i][0], HOST_TERMS[i][1])
          for (var i = 0; i < TERM_FIXES.length; i += 1) {
            var from = TERM_FIXES[i][0]
            if (!from) continue
            out = out.split(from).join(TERM_FIXES[i][1])
          }
          return out
        }

        function taskMentions() {
          var rows = sessionRows()
          var out = []
          for (var i = 0; i < rows.length; i += 1) {
            var name = rows[i].querySelector('b')
            var title = name ? name.textContent : ''
            var label = labelCache[title] || shortTitleClient(title)
            if (label) out.push({ id: rows[i].getAttribute('data-session'), label: label })
          }
          return out
        }

        // 你说「<任务称呼>，帮我看看进度」，点名就切目标，不用先去面板点一下。
        function matchTaskMention(text) {
          var t = String(text || '').trim()
          if (!t) return null
          var list = taskMentions()
          for (var i = 0; i < list.length; i += 1) {
            var label = list[i].label
            if (!label || t.indexOf(label) !== 0) continue
            var rest = t.slice(label.length).replace(/^[，,：:、\s]+/, '').trim()
            return { id: list[i].id, label: label, rest: rest }
          }
          return null
        }

        function warmAcks() {
          for (var i = 0; i < state.ackPhrases.length; i += 1) {
            fetchWithTimeout(api('tts'), {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ text: state.ackPhrases[i], rate: state.rate, voice: state.voice }),
            }, 20000).catch(function () { /* 预热失败不影响使用 */ })
          }
        }

        function speakAck() {
          if (state.ackEnabled === false) return
          if (!state.micOn) return
          var phrase = state.ackPhrases[Math.floor(Math.random() * state.ackPhrases.length)]
          speak(phrase)
        }

        async function deliverTranscript(rawText) {
          var text = applyTermFixes(rawText)
          var mention = matchTaskMention(text)
          if (mention && mention.id && mention.id !== state.sessionId) {
            state.sessionId = mention.id
            manualLockUntil = Date.now() + 30000
            markSelected()
            report('route/by-name', { label: mention.label })
            setHint('已切到：' + mention.label)
            if (!mention.rest) { addBubble('me', text); return }
            text = mention.rest
          } else if (mention && mention.rest) {
            text = mention.rest
          }
          var command = matchVoiceCommand(text)
          if (command === 'ackOff') { state.ackEnabled = false; persistSpeechPrefs(); setHint('已关闭应答音'); return }
          if (command === 'ackOn') { state.ackEnabled = true; persistSpeechPrefs(); setHint('已打开应答音'); warmAcks(); return }
          if (command) {
            addBubble('me', text)
            runVoiceCommand(command)
            return
          }
          addBubble('me', text)
          armSilentWatch()
          setHint('思考中…')
          speakAck()
          currentAssistant = null
          sentenceBuffer = ''
          if (state.inputMode === 'composer') {
            if (insertIntoComposer(text)) {
              setHint('已填入输入框（草稿），需要你按回车发送；想直接发就切「输入：直接问」')
              addBubble('tip', '文字已放进输入框，还没发送——按回车才会发出去')
              return
            }
            addBubble('err', '没找到输入框，已改为直接发送')
          }
          var asked = await fetchWithTimeout(api('ask'), {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ text: text, sessionId: state.sessionId || undefined }),
          }, 20000)
          if (asked.status === 404 || asked.status === 409) {
            // The target session is gone; forget it and let the host pick a live one.
            report('ask/retry-without-session', { status: asked.status })
            state.sessionId = null
            asked = await fetchWithTimeout(api('ask'), {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ text: text }),
            }, 20000)
          }
          var askedData = await asked.json()
          if (!asked.ok) {
            report('ask/failed', { status: asked.status, error: askedData && askedData.error, message: askedData && askedData.message, sessionId: state.sessionId })
            throw new Error(askedData.error || ('ask ' + asked.status))
          }
          if (askedData.fellBack) report('ask/fell-back', { requested: state.sessionId, used: askedData.sessionId })
          report('ask/sent', { sessionId: askedData.sessionId, title: askedData.title || null })
          state.sessionId = askedData.sessionId
          setHint('正在回答：' + (askedData.title || '未命名会话') + '…')
        }

        var SPLIT_SILENCE_MS = 900
        var SPLIT_MIN_PART_MS = 500

        function frameRms(frame) {
          var sum = 0
          for (var i = 0; i < frame.length; i += 1) sum += frame[i] * frame[i]
          return Math.sqrt(sum / frame.length)
        }

        function mergeFrames(list) {
          var total = 0
          var i
          for (i = 0; i < list.length; i += 1) total += list[i].length
          var merged = new Float32Array(total)
          var offset = 0
          for (i = 0; i < list.length; i += 1) { merged.set(list[i], offset); offset += list[i].length }
          return merged
        }

        // 环境声/别人说话常贴在你的话前面：整段送识别会把两句话拼成一句，整段做声纹又会被你的部分拉过阈值。
        // 这里按「够长的停顿」切成若干段，逐段验声纹，只有像你的段进入识别。
        function splitUtterance(captured, rate) {
          if (captured.length < 4) return [captured]
          var frameMs = (captured[0].length / rate) * 1000
          if (!(frameMs > 0)) return [captured]
          var levels = []
          var i
          for (i = 0; i < captured.length; i += 1) levels.push(frameRms(captured[i]))
          var sorted = levels.slice().sort(function (a, b) { return a - b })
          var p90 = sorted[Math.floor((sorted.length - 1) * 0.9)] || 0
          var gate = Math.max(0.006, p90 * 0.16)
          var parts = []
          var current = []
          var silence = 0
          function trimTail(list) {
            while (list.length && frameRms(list[list.length - 1]) < gate) list.pop()
            return list
          }
          for (i = 0; i < captured.length; i += 1) {
            if (levels[i] >= gate) {
              silence = 0
              current.push(captured[i])
              continue
            }
            silence += frameMs
            if (silence >= SPLIT_SILENCE_MS) {
              if (trimTail(current).length) parts.push(current)
              current = []
              continue
            }
            if (current.length) current.push(captured[i])
          }
          if (trimTail(current).length) parts.push(current)
          if (parts.length < 2) return [captured]
          // 把过短的碎段并进相邻段，避免一句被切出个几百毫秒的尾巴。
          var minFrames = Math.ceil(SPLIT_MIN_PART_MS / frameMs)
          var merged2 = []
          for (i = 0; i < parts.length; i += 1) {
            if (merged2.length && parts[i].length < minFrames) {
              merged2[merged2.length - 1] = merged2[merged2.length - 1].concat(parts[i])
            } else {
              merged2.push(parts[i])
            }
          }
          return merged2.length > 1 ? merged2 : [captured]
        }

        // 短段本来 fail-open（宿主对 <1.5 秒直接放行），但一段环境噪音也满足「短」，
        // 于是短段额外要求一个绝对下限：明显不像你就丢，而不是无条件放进来。
        var SHORT_PART_MIN_SCORE = 0.25

        function keepPart(verdict) {
          if (!verdict || verdict.enrolled !== true) return true
          if (verdict.pass === true) return true
          if (verdict.short !== true) return false
          return Number(verdict.score) >= SHORT_PART_MIN_SCORE
        }

        // 整段分数都远低于阈值时，多半是麦克风/环境变了（换耳机、离远了、房间变了），
        // 不是「来了别人」。此时按人丢弃会把自己的话也丢掉，所以放行并提示重新建模。
        var MISMATCH_BEST_SCORE = 0.5

        function mismatchDetected(scores) {
          var nums = []
          for (var i = 0; i < scores.length; i += 1) {
            if (typeof scores[i] === 'number') nums.push(scores[i])
          }
          if (nums.length < 2) return false
          return Math.max.apply(null, nums) < MISMATCH_BEST_SCORE
        }

        function rejectTranscript(text, message) {
          var tip = addBubble('tip', message)
          var resend = el('button', { class: 'btn', text: '仍要发送' })
          resend.onclick = function () { resend.remove(); void deliverTranscript(text) }
          tip.appendChild(document.createElement('br'))
          tip.appendChild(resend)
          setHint('声纹不匹配，已忽略')
          report('voiceprint/rejected', { split: true, chars: text.length })
        }

        async function finishUtterance(captured, rate) {
          if (state.busy) { report('asr/busy-dropped', { ms: captured.length }); return }
          state.busy = true
          setStatus('busy')
          setHint('识别中…')
          try {
            var parts = state.voiceGate ? splitUtterance(captured, rate) : [captured]
            var framesToSend = captured
            var gatedBySplit = false
            var allRejected = false
            if (parts.length > 1) {
              gatedBySplit = true
              var kept = []
              var partScores = []
              var dropped = 0
              for (var p = 0; p < parts.length; p += 1) {
                var partWav = encodeWav(resample(mergeFrames(parts[p]), rate, 16000), 16000)
                var partVerdict = await checkVoiceprintVoice(partWav)
                partScores.push(partVerdict && Number.isFinite(partVerdict.score) ? Math.round(partVerdict.score * 100) / 100 : null)
                if (keepPart(partVerdict)) kept.push(parts[p])
                else dropped += 1
              }
              var mismatch = mismatchDetected(partScores)
              report('voiceprint/split', { parts: parts.length, kept: kept.length, dropped: dropped, scores: partScores, mismatch: mismatch })
              if (mismatch) {
                framesToSend = captured
                addBubble('tip', '声纹和当前环境对不上（最高 ' + Math.max.apply(null, partScores.filter(function (s) { return typeof s === 'number' })) + '），这次照常识别；建议重新建模')
              } else if (kept.length > 0) {
                framesToSend = [].concat.apply([], kept)
                if (dropped > 0) addBubble('tip', '这句里有 ' + dropped + ' 段不像你，已剔除')
              } else {
                allRejected = true
              }
            }
            var merged = mergeFrames(framesToSend)
            var wav = encodeWav(resample(merged, rate, 16000), 16000)
            var response = await fetchWithTimeout(api('asr'), {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ wavBase64: toBase64(wav) }),
            }, 45000)
            var data = await response.json()
            if (!response.ok) throw new Error(data.error || ('asr ' + response.status))
            var text = String(data.text || '').trim()
            if (!text) { setHint('没听清，再说一次'); return }
            if (text.replace(/[。，、！？!?\s]/g, '').length < 3) { setHint('太短，已忽略'); return }
            if (allRejected) {
              rejectTranscript(text, '整段都不像你，已忽略')
              return
            }
            if (state.voiceGate && !gatedBySplit) {
              var verdict = await checkVoiceprintVoice(wav)
              if (verdict && verdict.enrolled && !verdict.pass) {
                rejectTranscript(text, '这句不像你（相似度 ' + Number(verdict.score).toFixed(2) + '，阈值 ' + verdict.threshold + '），已忽略')
                return
              }
              if (verdict && verdict.enrolled && verdict.pass) report('voiceprint/passed', { score: verdict.score, short: Boolean(verdict.short) })
            } else if (gatedBySplit) {
              report('voiceprint/passed', { score: null, split: true })
            }
            if (state.fixAsr) {
              try {
                var correction = await fetchWithTimeout(api('correct'), {
                  method: 'POST',
                  headers: { 'content-type': 'application/json' },
                  body: JSON.stringify({ text: text }),
                }, 9000)
                var fixed = await correction.json()
                if (fixed && fixed.engine === 'llm' && typeof fixed.text === 'string' && fixed.text.trim()) {
                  report('asr/corrected', { from: text.slice(0, 40), to: fixed.text.slice(0, 40) })
                  text = fixed.text.trim()
                }
              } catch (error) { report('asr/correct-failed', String(error)) }
            }
            await deliverTranscript(text)
          } catch (error) {
            addBubble('err', String(error && error.message ? error.message : error))
            setHint('出错了')
          } finally {
            state.busy = false
            setStatus(state.micOn ? 'live' : 'idle')
          }
        }

        var taskCard = null
        var taskWrap = null

        function toggleSessions() {
          if (!taskWrap) { void refreshSessions(true); return }
          if (taskWrap.style.display === 'none') {
            taskWrap.style.display = ''
            setHint('任务列表已展开')
            void refreshSessions(true)
          } else {
            taskWrap.style.display = 'none'
            setHint('任务列表已收起')
          }
        }

        // 语音的目标会话默认跟着 DSH 窗口走：你在 DSH 里切到哪个会话，说话就进哪个。
        // 两种信号，URL 优先（最准），其次是窗口标题与任务列表标题精确相等。
        var SESSION_ID_RE = /session-[0-9a-zA-Z-]{8,}/
        var manualLockUntil = 0

        function sessionFromUrl() {
          var text = String(location.hash || '') + ' ' + String(location.pathname || '')
          var m = SESSION_ID_RE.exec(text)
          return m ? m[0] : null
        }

        function sessionFromTitle() {
          var title = String(document.title || '').trim()
          if (!title) return null
          var rows = sessionRows()
          for (var i = 0; i < rows.length; i += 1) {
            var name = rows[i].querySelector('b')
            if (name && name.textContent.trim() === title) return rows[i].getAttribute('data-session')
          }
          return null
        }

        function adoptSession(id, source) {
          if (state.disposed || !id) return false
          if (Date.now() < manualLockUntil) return false
          if (id === state.sessionId) return false
          state.sessionId = id
          markSelected()
          report('auto-follow', { source: source, to: id })
          setHint('已跟随当前会话')
          return true
        }

        function followActiveSession() {
          if (state.disposed) return
          if (Date.now() < manualLockUntil) return
          var detected = sessionFromUrl()
          var source = 'url'
          if (!detected) { detected = sessionFromTitle(); source = 'title' }
          adoptSession(detected, source)
        }

        // URL / 标题都对不上时还有一条最可靠的信号：你在 DSH 里点会话列表的那一下。
        // 只在 document 上抓（我们自己的面板在 shadow root 里，不会串进来）。
        function sessionIdFromNode(node) {
          for (var depth = 0; node && depth < 8; depth += 1, node = node.parentElement) {
            if (!node.getAttribute) continue
            var id = node.getAttribute('data-session-id') || node.getAttribute('data-session') || node.getAttribute('data-id')
            if (id && SESSION_ID_RE.test(id)) return id
            var href = node.getAttribute('href')
            if (href) { var m = SESSION_ID_RE.exec(href); if (m) return m[0] }
          }
          return null
        }

        // 真机日志证明：页面跑在 dsh-app://app/，标题恒为「DS Bot」，DOM 里没有任何带 session id 的属性，
        // 所以 URL / 标题 / 点击三条信号全是空的。「几十秒后切过来」其实是回答流到达时 sse/adopt-send 顺带采纳的。
        // 可靠信号只有一条：应用自己请求那个会话时，URL 里必然带 session id。嗅探 fetch 即可即时跟随。
        var lastSniffAt = 0

        function sniffSession(url) {
          var text = String(url || '')
          if (!text || text.indexOf('/voice/') >= 0) return
          var hit = SESSION_ID_RE.exec(text)
          if (!hit) return
          var now = Date.now()
          if (now - lastSniffAt < 1500) return
          lastSniffAt = now
          adoptSession(hit[0], 'fetch')
        }

        function installTrafficSniffer() {
          if (window.__voiceFetchPatched) return
          window.__voiceFetchPatched = true
          var nativeFetch = window.fetch
          if (typeof nativeFetch === 'function') {
            window.fetch = function (input) {
              try { sniffSession(typeof input === 'string' ? input : (input && input.url)) } catch (error) { /* 嗅探失败不影响请求 */ }
              return nativeFetch.apply(this, arguments)
            }
          }
          var nativeOpen = window.XMLHttpRequest && window.XMLHttpRequest.prototype.open
          if (typeof nativeOpen === 'function') {
            window.XMLHttpRequest.prototype.open = function (method, url) {
              try { sniffSession(url) } catch (error) { /* ignore */ }
              return nativeOpen.apply(this, arguments)
            }
          }
        }

        // 真机 probe：会话行是 `wnFoaW_sessionRow`，选中态是 `wnFoaW_selected`，但没有任何 id 属性。
        // 所以改用「选中行 → 文本 → 匹配会话标题」这条纯 DOM 路径，再配一个 MutationObserver 即时触发。
        var sessionIndex = []

        async function refreshSessionIndex() {
          try {
            var data = await (await fetch(api('sessions'))).json()
            var items = Array.isArray(data.items) ? data.items : []
            sessionIndex = items.filter(function (row) { return row && row.id && row.title }).map(function (row) {
              return { id: row.id, title: String(row.title).trim() }
            })
          } catch (error) { /* 索引拿不到就等下一轮 */ }
        }

        function matchSessionByText(raw) {
          var text = String(raw || '').replace(/\s+/g, '')
          if (!text) return null
          var best = null
          for (var i = 0; i < sessionIndex.length; i += 1) {
            var title = sessionIndex[i].title.replace(/\s+/g, '')
            if (title && text.indexOf(title) >= 0) {
              if (!best || title.length > best.len) best = { id: sessionIndex[i].id, len: title.length }
            }
          }
          return best ? best.id : null
        }

        function selectedRowId() {
          var row = document.querySelector('[class*="sessionRow"][class*="selected"]') || document.querySelector('[class*="selected"][class*="sessionRow"]')
          if (!row) return null
          return matchSessionByText(row.textContent)
        }

        function watchSessionSelection() {
          if (typeof MutationObserver !== 'function') return
          var pending = null
          var observer = new MutationObserver(function () {
            if (pending) return
            pending = setTimeout(function () {
              pending = null
              var id = selectedRowId()
              if (id) adoptSession(id, 'dom')
            }, 250)
          })
          observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] })
        }

        function pageProbe() {
          var out = { href: String(location.href).slice(0, 160), title: String(document.title || '').slice(0, 80) }
          var nodes = document.querySelectorAll('[data-session-id], [data-session], [data-id], a[href*="session-"]')
          out.samples = []
          for (var i = 0; i < nodes.length && out.samples.length < 6; i += 1) {
            var n = nodes[i]
            var raw = n.getAttribute('data-session-id') || n.getAttribute('data-session') || n.getAttribute('data-id') || n.getAttribute('href') || ''
            if (raw) out.samples.push(String(raw).slice(0, 60))
          }
          var marked = document.querySelectorAll('.active, .selected, [aria-current], [aria-selected="true"]')
          out.marked = []
          for (var j = 0; j < marked.length && out.marked.length < 4; j += 1) {
            var m = marked[j]
            out.marked.push(String((m.getAttribute && (m.getAttribute('aria-current') || m.id || m.className)) || '').slice(0, 40))
          }
          return out
        }

        function markSelected() {
          if (!taskCard) return
          var rows = taskCard.querySelectorAll('.item')
          for (var i = 0; i < rows.length; i += 1) {
            rows[i].classList.toggle('sel', rows[i].getAttribute('data-session') === state.sessionId)
          }
        }

        async function refreshSessions(show) {
          try {
            var response = await fetch(api('sessions'))
            var data = await response.json()
            var items = Array.isArray(data.items) ? data.items.slice(0, 8) : []
            var list = el('div', { class: 'list' })
            for (var i = 0; i < items.length; i += 1) {
              var item = items[i]
              ensureLabel(item.title)
              var row = el('div', { class: 'item', title: item.preview || '', 'data-session': item.id })
              var meta = el('div', { class: 'meta' })
              meta.appendChild(el('b', { text: item.title || ('未命名 · ' + String(item.id || '').slice(-6)) }))
              meta.appendChild(el('span', { class: 'tag' + (item.status === 'running' ? ' run' : ''), text: item.status === 'running' ? '运行中' : '空闲' }))
              row.appendChild(meta)
              if (item.preview) row.appendChild(el('div', { class: 'sub', text: item.preview }))
              ;(function (id, label) {
                row.onclick = function () {
                  manualLockUntil = Date.now() + 30000
                  state.sessionId = id
                  markSelected()
                  setHint('已切换到：' + label)
                }
              })(item.id, item.title || ('未命名 · ' + String(item.id || '').slice(-6)))
              list.appendChild(row)
            }
            if (items.length === 0) list.appendChild(el('div', { class: 'hint', text: '还没有会话' }))
            if (show) {
              var firstOpen = !taskCard
              if (firstOpen) {
                var wrap = el('div', { class: 'row' })
                wrap.appendChild(el('div', { class: 'who', text: '任务' }))
                taskCard = el('div', { class: 'bubble taskscroll' })
                wrap.appendChild(taskCard)
                body.appendChild(wrap)
                taskWrap = wrap
              }
              taskCard.innerHTML = ''
              taskCard.appendChild(list)
              markSelected()
              // Only the first open scrolls: re-opening must not yank the transcript
              // away from the message the user was reading.
              if (firstOpen) body.scrollTop = body.scrollHeight
            }
            if (data.active && !state.sessionId) state.sessionId = data.active
          } catch (error) {
            if (show) addBubble('err', '读取任务失败：' + String(error))
          }
        }

        connect()
        void refreshSessions(false)
        void loadVoiceprint()
        void loadOfficialVoices()
        loadTermFixes()
        loadHostTerms()
        // A hidden window throttles timers, so wake the stream when the page returns.
        document.addEventListener('visibilitychange', function () {
          if (document.visibilityState !== 'visible') return
          if (state.disposed) return
          // 面板回到前台时一律重建连接：半开时 readyState 仍是 1，旧写法会直接 return，
          // 于是那条已经收不到 delta 的连接永远换不掉。
          report('sse/wake', { readyState: sse ? sse.readyState : -1 })
          if (sse) { try { sse.close() } catch (error) { /* ignore */ } }
          sse = null
          lastSseAt = Date.now()
          lastDataAt = Date.now()
          connect()
        })
        try {
          if (localStorage.getItem('dsh-voice-mic') === '1') {
            setTimeout(function () {
              if (state.micOn || state.disposed) return
              startMic().then(function () { setHint('已恢复待机，直接说话就行') }).catch(function (error) {
                report('mic/resume-failed', { name: error && error.name, message: error && error.message })
              })
            }, 800)
          }
        } catch (error) { /* ignore */ }
        addBubble('assistant', '我是语音助手。点“开始对话”后直接说话：问任务进度、让我读某个会话、或直接下指令，我会边说边做。')

        window.__voiceAssistantTest = {
          ask: async function (text) {
            addBubble('me', text)
            currentAssistant = null
            sentenceBuffer = ''
            var asked = await fetch(api('ask'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: text, sessionId: state.sessionId || undefined }) })
            var askedData = await asked.json()
            if (askedData.sessionId) state.sessionId = askedData.sessionId
            return askedData
          },
          speak: speak,
          speechText: toSpeechText,
          submit: deliverTranscript,
          toggleTasks: toggleSessions,
          stop: stopSpeaking,
          state: state,
        }

        state.dispose = function () {
          state.disposed = true
          stopMic()
          stopSpeaking()
          if (sse) { sse.close(); sse = null }
          if (host.parentNode) host.parentNode.removeChild(host)
          state.mounted = false
        }
      }

      return {
        isPlugin: true,
        name: 'voice-assistant-client',
        inject: [],
        apply: function (ctx) {
          report('apply', { hasEffect: typeof ctx.effect === 'function', effect: typeof ctx.effect })
          try {
            if (typeof ctx.effect === 'function') {
              ctx.effect(function () {
                mount()
                return function () { if (state.dispose) state.dispose() }
              })
            } else {
              mount()
            }
          } catch (error) {
            report('apply-failed', (error && error.stack) || error)
            throw error
          }
        },
      }
    },
  })
})()
