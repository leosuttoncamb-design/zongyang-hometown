import React from 'react';

/**
 * 隐私政策 / 用户协议。内容按 server.js 里真实的采集与存储行为写，
 * 改了后端的采集字段或第三方服务，这里要跟着改。
 */

const CONTACT = 'zongyangnet@yeah.net';
const UPDATED = '2026 年 8 月 27 日';

const Section = ({ title, children }) => (
  <section className="mt-9">
    <h2 className="font-heading text-lg font-black tracking-wide text-ink">{title}</h2>
    <div className="mt-3 space-y-3 font-body text-[15px] leading-[1.9] text-ink-muted">{children}</div>
  </section>
);

const List = ({ items }) => (
  <ul className="space-y-2 pl-1">
    {items.map((item, index) => (
      <li key={index} className="flex gap-2.5">
        <span className="mt-[0.7em] h-1 w-1 shrink-0 rounded-full bg-jade/50" />
        <span>{item}</span>
      </li>
    ))}
  </ul>
);

function PrivacyDoc() {
  return (
    <>
      <Section title="一、这份说明是关于什么的">
        <p>
          「遇见枞阳」是一个介绍枞阳县山水人文的个人网站，同时提供注册账号、聊天和「拾趣」图文发布功能。
          这份说明告诉你：我们收什么信息、为什么收、存在哪、存多久，以及你怎么把它们要回去或删掉。
        </p>
        <p>
          浏览风景、人文、宗族、方言、非遗、物产这些内容页 <strong className="text-ink">不需要登录</strong>，
          也不需要你提供任何个人信息。只有要发消息、发帖子时才需要注册。
        </p>
      </Section>

      <Section title="二、我们收集哪些信息">
        <p className="font-bold text-ink">1. 你主动提供的（注册后才有）</p>
        <List
          items={[
            '邮箱地址 —— 用于登录和找回账号。',
            '密码 —— 只存加盐后的 scrypt 摘要，服务器上没有明文，我们也无法还原出你的原始密码。',
            '昵称、所在乡镇、头像 —— 你自己填的，会展示给其他用户看。',
            '枞川号 —— 注册时自动分配的站内编号。',
            '如果用 Google 或 GitHub 登录：只读取你的邮箱、昵称和头像地址，不会读你的通讯录、仓库或任何其他数据。',
          ]}
        />

        <p className="mt-5 font-bold text-ink">2. 你使用功能时产生的（注册后才有）</p>
        <List
          items={[
            '聊天消息、群聊内容、好友关系、发送的图片与文件附件。',
            '「拾趣」发布的图文内容、点赞记录，以及评论（含语音评论的录音文件）。帖子和评论都要审核通过才对其他人公开。',
            '个性设置：字体、聊天背景、气泡颜色。',
          ]}
        />

        <p className="mt-5 font-bold text-ink">3. 自动记录的访问日志（不登录也会记）</p>
        <List
          items={[
            'IP 地址，以及据此查到的大致城市（精确到市级，不是你的具体位置）。',
            '设备类型、品牌型号、操作系统、浏览器版本 —— 来自浏览器发送的 User-Agent。',
            '访问时间、访问来源页面（referrer）。',
            '只有你在乡镇地图上主动点击「测距」时，才会用到浏览器的定位权限并记录一次经纬度。不点就不会取，浏览器也会先弹窗问你。',
          ]}
        />
        <p>
          这些日志用来了解有多少人来看、从哪来、用什么设备看，以便决定优化方向。它们不会被用于广告投放，
          也不会和第三方做用户画像交换。
        </p>
      </Section>

      <Section title="三、我们不收集什么">
        <List
          items={[
            '不收集身份证号、手机号、银行卡、支付信息。',
            '不接入任何第三方广告或统计 SDK（没有百度统计、Google Analytics、友盟这类）。',
            '不读取你的通讯录、相册（除非你主动选择一张图上传）、短信或通话记录。',
            '不在你的设备上安装任何追踪程序。',
          ]}
        />
      </Section>

      <Section title="四、Cookie 与本地存储">
        <p>
          登录后会写入一个名为登录凭证的 Cookie，它带有 HttpOnly 标记（网页脚本读不到）、
          SameSite 限制（别的网站无法借用）和 Secure 标记（只在 HTTPS 下发送）。
          这个 Cookie 只用来维持登录状态，不用于追踪。
        </p>
        <p>浏览器本地存储里只放你的界面偏好（比如上次看到哪一页），不放任何身份凭证。</p>
      </Section>

      <Section title="五、信息存在哪里、会给谁">
        <p>
          数据存放在我们自己租用的服务器上（境外机房），以文件形式保存，不对外提供数据库访问。
          我们不出售、不出租、不交换你的个人信息。以下是必要的第三方服务，以及它们各自会接触到什么：
        </p>
        <List
          items={[
            'Cloudflare —— CDN 与防护，所有访问都经过它，它能看到你的 IP 和访问的地址。',
            'Google / GitHub —— 只有你选择用它们登录时才涉及，用于验证你的身份。',
            'yeah.net 邮件服务 —— 用于给你发注册验证码，会接触到你的邮箱地址。',
            'ip-api.com、ipwho.is、ipapi.co —— 把访客 IP 换算成城市名，会接触到 IP。',
            'OpenStreetMap Nominatim —— 只有你主动测距时才调用，用于把经纬度换成地名。',
            'fonts.loli.net —— 加载中文字体，会接触到你的 IP。',
          ]}
        />
      </Section>

      <Section title="六、保存多久">
        <List
          items={[
            '账号信息：账号存在期间一直保留，注销后删除。',
            '聊天记录：保留在服务器上，直到你或对方删除该消息，或注销账号。',
            '邮箱验证码：7 天后自动清除。',
            '登录会话：过期后自动清除。',
            '访问日志：只保留最近的若干条，超出后自动滚动删除，不会无限累积。',
          ]}
        />
      </Section>

      <Section title="七、你的权利">
        <p>
          你可以随时查看和修改自己的昵称、头像、乡镇和密码 —— 在页面右上角头像里就能改。
          如果你想要一份自己数据的副本、想更正某些信息，或者想注销账号并删除全部数据，
          发邮件到 <a className="font-bold text-jade underline decoration-jade/40 underline-offset-4" href={`mailto:${CONTACT}`}>{CONTACT}</a>，
          我们会在收到后尽快处理并回复你处理结果。
        </p>
        <p>
          注销会删除你的账号、昵称、头像、聊天记录和拾趣帖子。已经被别人转发或引用的内容，
          我们会尽力删除但不能保证百分之百清除干净。
        </p>
      </Section>

      <Section title="八、未成年人">
        <p>
          本站不面向 14 周岁以下儿童。如果你是未成年人，请在监护人陪同下使用；
          若我们发现收集了 14 周岁以下儿童的信息，会尽快删除。
        </p>
      </Section>

      <Section title="九、安全与局限">
        <p>
          我们做了这些防护：密码加盐哈希存储、登录凭证走 HttpOnly Cookie、登录和注册接口有频率限制、
          上传文件做类型校验、管理后台独立口令。
        </p>
        <p>
          但这是一个个人维护的小站，不是商业级平台。我们无法承诺绝对安全 ——
          请不要在聊天中发送身份证、银行卡、密码等敏感信息。一旦发生数据泄露，我们会在站内公告说明情况。
        </p>
      </Section>

      <Section title="十、变更">
        <p>
          这份说明如有修改，会更新页面顶部的日期。涉及重大变更（比如新增数据用途）时，会在站内显著位置提示。
        </p>
      </Section>
    </>
  );
}

function TermsDoc() {
  return (
    <>
      <Section title="一、关于本站">
        <p>
          「遇见枞阳」（wenwu.online）是一个由个人开发和维护的家乡文化网站，免费提供内容浏览、
          账号注册、聊天与「拾趣」图文发布服务。使用本站即表示你同意以下条款。
        </p>
      </Section>

      <Section title="二、账号">
        <List
          items={[
            '注册需要一个能收信的邮箱。请妥善保管密码，通过你账号做出的操作视为你本人所为。',
            '一人一号。不要注册用于冒充他人、机器批量注册或转卖的账号。',
            '昵称不得冒用他人身份、不得包含侮辱性或违法内容。管理员有权直接修改违规昵称。',
            '发现账号被盗，请立即修改密码并联系我们。',
          ]}
        />
      </Section>

      <Section title="三、内容规范">
        <p>你在本站发布的任何内容（聊天消息、拾趣帖子、图片、昵称、头像）都不得包含：</p>
        <List
          items={[
            '违反中国法律法规的内容。',
            '侮辱、诽谤、人身攻击、骚扰他人的内容。',
            '色情、暴力、赌博、毒品相关内容。',
            '他人的私人信息（电话、住址、身份证号、照片等）—— 未经本人同意不得发布。',
            '广告、垃圾信息、诈骗链接、恶意软件。',
            '侵犯他人著作权、商标权的内容。',
          ]}
        />
        <p>
          「拾趣」的帖子和评论发布后都进入待审队列，管理员审核通过才会对其他人公开。
          审核期间你能在页面上看到自己发的内容，其他人看不到。管理员有权不说明理由地拒绝、
          下架任何内容，或对违规账号做封禁处理。
        </p>
        <p>
          帖子作者可以删除自己帖子下的任何评论，也可以拉黑骚扰者 ——
          被拉黑的人在该帖下的评论不会再对任何人显示。
        </p>
      </Section>

      <Section title="四、内容的归属与使用">
        <p>
          你发布的内容著作权仍归你自己。为了让内容能在本站正常展示，你授予本站
          在本站范围内展示、存储、以及为适配不同屏幕而做技术性处理（压缩、裁剪缩略图）的权利。
          你随时可以删除自己发布的内容，删除后这项授权即终止。
        </p>
        <p>
          本站自行整理的介绍文字、地图数据与页面设计，未经许可请勿整站抄袭或用于商业用途；
          个人转载请注明来源。站内使用的风景照片均标注了各自的来源与授权，
          如果你是某张照片的权利人且认为使用不当，联系我们会立即下架。
        </p>
      </Section>

      <Section title="五、服务的可用性">
        <p>
          这是个人维护的项目，没有商业运营团队，也没有 SLA 承诺。服务器维护、升级、
          意外故障或不可抗力都可能导致暂时无法访问或数据丢失。请对重要内容自行留存备份。
        </p>
        <p>本站保留随时调整功能、暂停或终止服务的权利。若决定长期关站，会提前在站内公告。</p>
      </Section>

      <Section title="六、免责">
        <p>
          站内的历史、地理、方言、宗族等内容来自公开资料整理与民间口述，我们尽力核对，
          但不保证全部准确无误，不能作为学术引用或任何决策依据。发现错误欢迎指出。
        </p>
        <p>
          用户之间通过聊天产生的纠纷、交易或线下往来，与本站无关，请自行判断风险。
          本站不对用户发布的内容承担责任，但在收到有效举报后会及时处理。
        </p>
      </Section>

      <Section title="七、条款变更与联系">
        <p>
          条款如有修改会更新顶部日期。继续使用本站视为接受新条款。
          有任何问题、举报或建议，发邮件到{' '}
          <a className="font-bold text-jade underline decoration-jade/40 underline-offset-4" href={`mailto:${CONTACT}`}>{CONTACT}</a>。
        </p>
      </Section>
    </>
  );
}

const DOCS = {
  privacy: { heading: '隐私政策', sub: '我们收什么、怎么用、怎么删', Body: PrivacyDoc },
  terms: { heading: '用户协议', sub: '使用本站的规则与边界', Body: TermsDoc },
};

export default function LegalPage({ doc }) {
  const { heading, sub, Body } = DOCS[doc] || DOCS.privacy;

  return (
    <div className="mx-auto max-w-3xl px-6 pb-24 pt-24 md:pt-32">
      <header className="border-b border-[#e6d6ae] pb-6">
        <h1 className="font-heading text-3xl font-black tracking-wider text-ink md:text-4xl">{heading}</h1>
        <p className="mt-2 font-body text-sm font-bold text-ink-muted">{sub}</p>
        <p className="mt-4 font-body text-xs text-ink-muted/70">最近更新：{UPDATED}</p>
      </header>

      <Body />

      <p className="mt-14 border-t border-[#e6d6ae] pt-6 font-body text-xs leading-relaxed text-ink-muted/70">
        遇见枞阳 · wenwu.online —— 一个人做的家乡站，说明写得直白一点，有看不明白的地方直接来问。
      </p>
    </div>
  );
}
