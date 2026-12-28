/**
 * 网站统一联系邮箱。
 *
 * 当前域名邮箱尚未开通，也没有完成收发测试，所以默认关闭：
 * 关闭时页脚与光印底部说明都不会输出邮箱地址或 mailto 链接。
 * 只有 Cloudflare Email Routing 等方案启用并通过收发测试后，才把
 * contactEmailEnabled 改为 true，并重新构建、验证后再发布。
 */
export const contactEmailEnabled = false;
export const contactEmail = contactEmailEnabled ? 'hello@rockyou.cn' : undefined;
