// Roda antes da página aparecer, para não piscar o tema errado
try{if(localStorage.getItem('juros-cor')==='claro')document.documentElement.dataset.cor='claro'}catch{}
