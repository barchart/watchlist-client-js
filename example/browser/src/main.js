import { createApp } from 'vue';
import JsonViewer from 'vue3-json-viewer';
import 'vue3-json-viewer/dist/vue3-json-viewer.css';

import App from './components/App.vue';
import store from './store.js';

const app = createApp(App);

app.use(JsonViewer);
app.config.globalProperties.$store = store;
app.mount('#app');
