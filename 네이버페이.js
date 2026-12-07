// ==UserScript==
// @name         네이버페이 포인트 자동 받기
// @namespace    http://adguard.com/
// @version      4.5.0
// @description  네이버페이 클릭적립 + 보험 클릭미션 + 쇼핑 지원금 + 카페 혜택 + 마이카 클릭미션 + 쇼핑 쿠폰 자동 수령
// @author       Feature Planner
// @match        https://campaign2.naver.com/npay/v2/click-point/*
// @match        https://insurance.pay.naver.com/*
// @match        https://mkt.naver.com/*
// @match        https://mycar.naver.com/*
// @match        https://campaign2.naver.com/npay/cafe/*
// @match        https://shopping.naver.com/*
// @match        https://*.shopping.naver.com/*
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/aaeejak/naver_point/main/%EB%84%A4%EC%9D%B4%EB%B2%84%ED%8E%98%EC%9D%B4.js
// @downloadURL  https://raw.githubusercontent.com/aaeejak/naver_point/main/%EB%84%A4%EC%9D%B4%EB%B2%84%ED%8E%98%EC%9D%B4.js
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    console.log('[NaverPay AP] 스크립트 로드됨 v4.5.0 — ' + window.location.href);

    // ── 모달/팝업 닫기 + 스크롤 잠금 해제 ──
    function dismissModals() {
        // 모달 닫기 버튼 클릭
        const closeBtn = document.querySelector('button[class*="모달 닫기"], button[aria-label*="닫기"], button[class*="modal_close"], button[class*="close"]');
        if (closeBtn) { closeBtn.click(); console.log('[NaverPay AP] 모달 닫기 ✅'); }
        // body/html overflow:hidden 강제 해제 (모달이 스크롤 막는 것 방지)
        document.body.style.overflow = 'auto';
        document.documentElement.style.overflow = 'auto';
    }

    const sleep = ms => new Promise(r => setTimeout(r, ms));

    // 숨긴 iframe으로 미션 URL 로드 → 랜딩 페이지가 뜰 시간을 준 뒤 제거
    function hitInFrame(url, stayMs = 3000, timeoutMs = 10000) {
        return new Promise(resolve => {
            const f = document.createElement('iframe');
            f.setAttribute('aria-hidden', 'true');
            f.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;border:0;opacity:0;pointer-events:none';
            let done = false;
            const finish = () => {
                if (done) return;
                done = true;
                setTimeout(() => { f.remove(); resolve(); }, stayMs);
            };
            f.onload = finish; // 랜딩이 프레임을 거부해도 load는 발생함 (요청은 이미 서버에 도달)
            setTimeout(finish, timeoutMs);
            f.src = url;
            document.body.appendChild(f);
        });
    }

    // 예비 수단: 한 번 누르면 팝업 하나를 열어 미션을 차례로 방문 (사용자 클릭이라 팝업 차단 안 걸림)
    function showManualButton(urls) {
        if (document.getElementById('naverpay-ap-btn')) return;
        const b = document.createElement('button');
        b.id = 'naverpay-ap-btn';
        b.type = 'button';
        b.textContent = `포인트 미션 ${urls.length}개 직접 받기`;
        b.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;padding:10px 14px;border:0;border-radius:20px;background:#03c75a;color:#fff;font-size:14px;font-weight:700;box-shadow:0 2px 8px rgba(0,0,0,.25);cursor:pointer';
        b.onclick = () => {
            const w = window.open('about:blank', 'naverpay_ap');
            if (!w) { b.textContent = '팝업이 차단됨 — 이 사이트 팝업 허용 필요'; return; }
            b.disabled = true;
            let i = 0;
            const next = () => {
                if (i >= urls.length) {
                    try { w.close(); } catch (e) {}
                    b.textContent = '완료 ✅';
                    setTimeout(() => b.remove(), 2000);
                    return;
                }
                b.textContent = `받는 중… ${i + 1}/${urls.length}`;
                w.location.href = urls[i++];
                setTimeout(next, 3500);
            };
            next();
        };
        document.body.appendChild(b);
        setTimeout(() => b.remove(), 60000);
    }

    // ── 백그라운드 미션 실행기 (보험 / 마이카 공통) ──
    function runBackgroundMissions(selectors, delayMs = 2500) {
        let found = false;
        let pollTimeout;
        let pollCount = 0;

        function poll() {
            if (found) return;
            pollCount++;

            // 첫 폴링 시 모달 닫기 + 스크롤 잠금 해제
            if (pollCount <= 3) dismissModals();

            // lazy-load 대응: 페이지 끝까지 점진 스크롤
            window.scrollBy(0, window.innerHeight);

            const els = [];
            for (const sel of selectors) {
                document.querySelectorAll(sel).forEach(el => el.href && els.push(el));
                if (els.length) break;
            }
            console.log(`[NaverPay AP] 폴링 #${pollCount} — ${els.length}개 발견`);
            if (!els.length) { pollTimeout = setTimeout(poll, 1000); return; }

            found = true;
            window.scrollTo(0, 0);
            const urls = [...new Set(els.map(el => el.href))];
            console.log('[NaverPay AP] 미션 URL:', urls);

            // window.open / el.click()은 사용자 동작 없이 호출되면 Chrome 팝업 차단에 걸림.
            // 숨긴 iframe으로 클릭 URL을 로드하면 팝업 없이 같은 요청(쿠키·리퍼러 포함)이 나감.
            (async () => {
                for (let i = 0; i < urls.length; i++) {
                    console.log(`[NaverPay AP] 미션 ${i + 1}/${urls.length} 로드: ${urls[i]}`);
                    await hitInFrame(urls[i]);
                    await sleep(delayMs);
                }
                console.log('[NaverPay AP] 모든 미션 클릭 요청 완료 ✅');
                showManualButton(urls);
            })();
        }

        // Next.js SPA라 렌더링이 늦음 — 3초 후 시작
        setTimeout(poll, 3000);
        setTimeout(() => { found = true; clearTimeout(pollTimeout); }, 30000);
    }

    // ── 캠페인 팝업 클릭적립 ──
    function runCampaignClaimer() {
        const check = () => {
            const popup = document.querySelector('.type_no_points');
            if (popup && popup.style.display !== 'none') {
                const btn = popup.querySelector('.popup_link');
                if (btn) { btn.click(); console.log('[NaverPay AP] 캠페인 팝업 클릭 ✅'); }
            }
        };
        const target = document.querySelector('.type_no_points');
        if (target) {
            new MutationObserver(check).observe(target, { attributes: true, attributeFilter: ['style'] });
        } else {
            const obs = new MutationObserver(() => {
                const el = document.querySelector('.type_no_points');
                if (el) { obs.disconnect(); check(); new MutationObserver(check).observe(el, { attributes: true, attributeFilter: ['style'] }); }
            });
            obs.observe(document.body || document.documentElement, { childList: true, subtree: true });
        }
        check();
    }

    // ── 스토어 디스커버리 ──
    function runStoreClaimer() {
        const tryClick = () => {
            const btn = document.querySelector('button.btn_drawing') || Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('지원금 확인'));
            if (btn) { btn.click(); console.log('[NaverPay AP] 스토어 클릭 ✅'); return true; }
            return false;
        };
        if (!window.location.pathname.includes('store_discovery')) return;
        if (tryClick()) return;
        const iv = setInterval(() => { if (tryClick()) clearInterval(iv); }, 500);
        setTimeout(() => clearInterval(iv), 15000);
    }

    // ── 카페 혜택 ──
    function runCafeClaimer() {
        const tryClick = () => {
            const btn = document.querySelector('button.btn_benefit');
            if (btn && window.getComputedStyle(btn).display !== 'none' && !btn.disabled) {
                btn.click();
                console.log('[NaverPay AP] 카페 혜택 클릭 ✅');
                return true;
            }
            return false;
        };
        if (tryClick()) return;
        const iv = setInterval(() => { if (tryClick()) clearInterval(iv); }, 500);
        setTimeout(() => clearInterval(iv), 15000);
    }

    // ── 쇼핑 쿠폰 자동 받기 + 닫기 ──
    function runShoppingCouponClaimer() {
        setInterval(() => {
            const closeBtn = Array.from(document.querySelectorAll('button[class*="_CommonPopupButton-module_button"]')).find(b => b.textContent.trim() === '닫기');
            if (closeBtn) {
                closeBtn.click();
                console.log('[NaverPay AP] 쇼핑 쿠폰 팝업 닫기 ✅');
                return;
            }
            // 네이버가 클래스명을 자주 바꿔서 여러 후보로 탐색 (해시 접미사는 무시)
            const coupon = document.querySelector([
                'button[class*="Coupon-module_button_download"]:not([data-ap]):not([disabled])',
                'button[data-shp-contents-type="cupn"]:not([data-ap]):not([disabled])',
                'span[class*="CouponElement-module_circle"]:has(path[d^="M1 13.837"]):not([data-ap])'
            ].join(', '));
            if (coupon) {
                coupon.dataset.ap = '1';
                coupon.click();
                console.log('[NaverPay AP] 쇼핑 쿠폰 받기 클릭 ✅', coupon.dataset.shpContentsDtl || '');
            }
        }, 500);
    }

    // ── 라우터 ──
    const host = window.location.hostname;
    const path = window.location.pathname;

    console.log(`[NaverPay AP] 라우팅: host=${host}, path=${path}`);

    if (host.includes('insurance.pay.naver.com')) {
        runBackgroundMissions([
            'a[data-au-element="clkMission"]',
            'a[href*="ica.pay.naver.com/inventory/r/click"]',
            'a[class*="type-click"][class*="PointMission"]'
        ]);
    } else if (host.includes('mycar.naver.com')) {
        runBackgroundMissions([
            'a[data-au="point.item"][data-au-service="mycar"]',
            'a[href*="ica.pay.naver.com/inventory/r/click/mycar"]'
        ]);
    } else if (host.includes('campaign2.naver.com')) {
        if (path.includes('/npay/cafe')) runCafeClaimer();
        else runCampaignClaimer();
    } else if (host.includes('mkt.naver.com')) {
        runStoreClaimer();
    } else if (host.includes('shopping.naver.com')) {
        runShoppingCouponClaimer();
    }
})();
