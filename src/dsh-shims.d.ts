/**
 * DSH 运行时包的类型 shim（构建期使用；运行时经 profile hoisted node_modules 解析）。
 * 刻意不在 dependencies/peerDependencies 声明 @deepseek-ai/*，
 * 以避免 plugin-manager 的版本兼容性检查与额外下载。
 */
declare module '@deepseek-ai/schemastery' {
  const z: any;
  export default z;
}

declare module '@deepseek-ai/dsh-tools' {
  export function defineTool(tool: any): any;
}
