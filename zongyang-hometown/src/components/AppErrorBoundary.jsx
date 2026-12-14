import React from 'react';

/**
 * 最外层的兜底。以前根组件一抛错整页就是白的，用户只能干看着。
 * 这里至少留个能点的「重新加载」，顺便把错误打到控制台方便排查。
 */
export default class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error('页面出错了:', error, info);
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <div className="flex min-h-[100svh] flex-col items-center justify-center gap-4 bg-cream px-8 text-center">
        <p className="font-heading text-lg font-bold text-ink">页面没能打开</p>
        <p className="font-body text-sm leading-relaxed text-ink-muted">
          可能是版本刚更新过。重新加载一下通常就好了。
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-xl bg-jade px-6 py-2.5 font-body text-sm font-black text-white active:bg-jade-dark"
        >
          重新加载
        </button>
      </div>
    );
  }
}
