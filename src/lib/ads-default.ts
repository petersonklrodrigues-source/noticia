export const SIDEBAR_AD_CODE = `<script async fetchpriority="high" data-cfasync="false" src="https://bauval.org/21/df42f2460e053c40233091b05a232428"></script>
<div id="container-df42f2460e053c40233091b05a232428"></div>
<script data-cfasync="false" src="https://abscloud.org/1/4f8510689b34d26368fd72a3c527cc02"></script>`;

export const IN_ARTICLE_AD_CODE = `<script async fetchpriority="high" data-cfasync="false" src="https://bauval.org/21/df42f2460e053c40233091b05a232428"></script>
<div id="container-df42f2460e053c40233091b05a232428"></div>
<script data-cfasync="false" src="https://bauval.org/14/136952c99f2f35cedc4a38f7759a4c9c"></script>`;

export const DEFAULT_ADS = {
  sidebar: { mode: "network" as const, title: "", image: "", text: "", link: "", code: SIDEBAR_AD_CODE },
  "in-article": { mode: "network" as const, title: "", image: "", text: "", link: "", code: IN_ARTICLE_AD_CODE },
};
