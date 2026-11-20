import { render } from 'preact';
import '../../src/ui/extension-page.css';
import './review.css';
import { ReviewApp } from './review-app';

render(<ReviewApp />, document.getElementById('app')!);
