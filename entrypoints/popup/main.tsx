import { render } from 'preact';
import '../../src/ui/extension-page.css';
import './word-list.css';
import { WordListApp } from './word-list-app';

render(<WordListApp />, document.getElementById('app')!);
