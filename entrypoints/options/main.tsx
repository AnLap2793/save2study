import { render } from 'preact';
import '../../src/ui/extension-page.css';
import './options.css';
import { OptionsApp } from './options-app';

render(<OptionsApp />, document.getElementById('app')!);
