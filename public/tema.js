(function () {
  var salvo = null
  try { salvo = localStorage.getItem('tema') } catch (e) {}
  var escuro = salvo ? salvo === 'escuro' : matchMedia('(prefers-color-scheme: dark)').matches
  document.documentElement.classList.toggle('dark', escuro)
})()
