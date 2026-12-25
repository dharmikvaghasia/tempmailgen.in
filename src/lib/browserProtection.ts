if (import.meta.env.PROD) {
  document.addEventListener('contextmenu', (event) => event.preventDefault());

  document.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    const blocked =
      key === 'f12' ||
      ((event.ctrlKey || event.metaKey) && ['u', 's'].includes(key)) ||
      ((event.ctrlKey || event.metaKey) && event.shiftKey && ['i', 'j', 'c', 'k'].includes(key));

    if (blocked) {
      event.preventDefault();
      event.stopPropagation();
    }
  });
}
