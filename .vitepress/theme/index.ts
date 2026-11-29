import DefaultTheme from 'vitepress/theme';
import type { Theme } from 'vitepress';
import EnhancedMermaid from './EnhancedMermaid.vue';

export default {
	extends: DefaultTheme,
	enhanceApp({ app }) {
		app.component('Mermaid', EnhancedMermaid);
	}
} satisfies Theme;
