document.addEventListener('DOMContentLoaded', async () => {
    const statusBadge = document.getElementById('site-status');
    const loadingState = document.getElementById('loading-state');
    const errorState = document.getElementById('error-state');
    const errorMessage = document.getElementById('error-message');
    const couponsList = document.getElementById('coupons-list');

    try {
        // 1. Get current tab URL
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        
        if (!tab || !tab.url) {
            throw new Error("Cannot access current tab.");
        }

        const url = new URL(tab.url);
        const domain = url.hostname.replace('www.', '');
        
        statusBadge.textContent = domain;

        // 2. Fetch Store ID
        const storeId = await getStoreId(domain);
        
        if (!storeId) {
            throw new Error("Maple doesn't support this site yet.");
        }

        // 3. Fetch Coupons
        const data = await getCoupons(storeId);
        
        if (!data || !data.coupons || data.coupons.length === 0) {
            throw new Error("No coupons found for this site.");
        }

        // 4. Display Coupons
        renderCoupons(data.coupons);
        
        loadingState.classList.add('hidden');
        couponsList.classList.remove('hidden');

    } catch (err) {
        console.error(err);
        loadingState.classList.add('hidden');
        errorState.classList.remove('hidden');
        errorMessage.textContent = err.message;
        statusBadge.textContent = "Error";
    }
});

async function getStoreId(domain) {
    const apiUrl = 'https://d.joinhoney.com/v3';
    const params = new URLSearchParams({
        operationName: 'ext_getStorePartialsByDomain',
        variables: JSON.stringify({ domain: domain })
    });

    try {
        const response = await fetch(`${apiUrl}?${params.toString()}`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        const json = await response.json();
        
        if (json.data && json.data.getPartialURLsByDomain && json.data.getPartialURLsByDomain.length > 0) {
            // Return the first store ID found
            return json.data.getPartialURLsByDomain[0].storeId;
        }
        return null;
    } catch (error) {
        console.error("Error fetching store ID:", error);
        return null;
    }
}

async function getCoupons(storeId) {
    const apiUrl = `https://d.joinhoney.com/stores/${storeId}?coupons=1`;

    try {
        const response = await fetch(apiUrl, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        const json = await response.json();
        return json;
    } catch (error) {
        console.error("Error fetching coupons:", error);
        return null;
    }
}

function renderCoupons(coupons) {
    const container = document.getElementById('coupons-list');
    container.innerHTML = '';

    // Filter for valid coupons (has code)
    const validCoupons = coupons.filter(c => c.code);

    if (validCoupons.length === 0) {
        throw new Error("No active coupon codes found.");
    }

    validCoupons.forEach(coupon => {
        const card = document.createElement('div');
        card.className = 'coupon-card';

        const discount = coupon.meta && coupon.meta.percentOff ? coupon.meta.percentOff : 
                         (coupon.meta && coupon.meta.dollarOff ? `$${coupon.meta.dollarOff} Off` : 'Discount');
        
        const description = coupon.description || "Save money on your purchase";
        const code = coupon.code;
        const lastSuccess = coupon.applied_acc_last_ts ? new Date(coupon.applied_acc_last_ts * 1000).toLocaleDateString() : 'Recently';

        card.innerHTML = `
            <div class="coupon-header">
                <span class="discount-amount">${discount}</span>
                <span class="coupon-meta">Verified</span>
            </div>
            <div class="coupon-description">${description}</div>
            <div class="coupon-action">
                <div class="code-display">${code}</div>
                <button class="copy-btn" data-code="${code}">Copy</button>
            </div>
        `;

        container.appendChild(card);
    });

    // Add event listeners for copy buttons
    document.querySelectorAll('.copy-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const code = e.target.getAttribute('data-code');
            navigator.clipboard.writeText(code).then(() => {
                const originalText = e.target.textContent;
                e.target.textContent = 'Copied!';
                e.target.classList.add('copied');
                setTimeout(() => {
                    e.target.textContent = originalText;
                    e.target.classList.remove('copied');
                }, 2000);
            });
        });
    });
}
