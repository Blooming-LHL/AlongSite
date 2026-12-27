(() => {
  const library = document.currentScript.dataset.library;
  let ready;
  function load() {
    return ready ??= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = library;
      script.onload = () => {
        mermaid.initialize({
          startOnLoad: false, securityLevel: 'strict', theme: 'base',
          themeVariables: {
            primaryColor: '#f5f2ff', primaryBorderColor: '#aa98cf', primaryTextColor: '#30294d',
            lineColor: '#77639d', clusterBkg: '#fbfaff', clusterBorder: '#cfc4eb',
            edgeLabelBackground: '#ffffff', fontFamily: 'system-ui, sans-serif'
          },
          flowchart: { htmlLabels: false, curve: 'rounded', nodeSpacing: 24, rankSpacing: 40 }
        });
        resolve(mermaid);
      };
      script.onerror = reject;
      document.head.append(script);
    });
  }
  document.querySelectorAll('.mermaid-chart').forEach((chart, index) => {
    const details = chart.closest('details');
    async function draw() {
      if (details && !details.open) return;
      details?.removeEventListener('toggle', draw);
      try {
        const renderer = await load();
        const { svg } = await renderer.render('diagram-' + index, chart.textContent.trim());
        chart.innerHTML = svg;
      } catch (error) {
        console.error('Mermaid diagram unavailable', error);
      }
    }
    details?.addEventListener('toggle', draw);
    draw();
  });
})();
