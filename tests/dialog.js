HTMLDialogElement.prototype.showModal = function showModal() {
  this.open = true;
};

HTMLDialogElement.prototype.close = function close(value = '') {
  this.returnValue = value;
  this.open = false;
  this.dispatchEvent(new Event('close'));
};

export function answer(yes) {
  document.querySelector('dialog.ask').close(yes ? 'yes' : '');
}
