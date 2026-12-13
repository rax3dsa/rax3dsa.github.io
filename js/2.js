(function(){try{var m=localStorage.getItem('rax_theme')||'dark',d=document.documentElement;
var l=m==='light'||(m==='auto'&&matchMedia('(prefers-color-scheme: light)').matches);
d.setAttribute('data-theme',l?'light':(m==='black'?'black':'dark'));
var t=document.querySelector('meta[name=theme-color]');if(t)t.setAttribute('content',l?'#f5f0e4':(m==='black'?'#000000':'#1e1c18'));}catch(e){}})();
