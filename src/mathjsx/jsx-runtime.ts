import { jsx as _jsx, jsxs as _jsxs, Fragment } from 'react/jsx-runtime';
import { mathProps } from './shared';
export { Fragment };
export type { JSX } from 'react/jsx-runtime';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function jsx(type: any, props: any, key?: any) { return _jsx(type, mathProps(type, props), key); }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function jsxs(type: any, props: any, key?: any) { return _jsxs(type, mathProps(type, props), key); }
