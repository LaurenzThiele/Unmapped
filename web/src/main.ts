import './styles/main.css';
import { startApp } from './ui/app';

const app = document.querySelector<HTMLDivElement>('#app');
if (app) void startApp(app);
