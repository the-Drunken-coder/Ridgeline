import { reset } from './main';

window.openStarterReplay = feature => {
  document.querySelector('#example').value = 'drawing';
  reset([feature]);
};
