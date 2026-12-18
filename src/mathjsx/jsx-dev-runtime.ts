import { jsxDEV as _jsxDEV, Fragment } from 'react/jsx-dev-runtime';
import { mathProps } from './shared';
export { Fragment };
export type { JSX } from 'react/jsx-dev-runtime';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function jsxDEV(type: any, props: any, key: any, isStatic: boolean, source?: any, self?: any) { const p = mathProps(type, props); return _jsxDEV(type, p, key, p === props ? isStatic : false, source, self); }
