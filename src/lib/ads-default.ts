export const NATIVE_BANNER_CODE = `<script async fetchpriority="high" data-cfasync="false" src="https://bauval.org/21/df42f2460e053c40233091b05a232428"></script>
<div id="container-df42f2460e053c40233091b05a232428"></div>`;

export const DEFAULT_ADS = {
  sidebar: { mode: "network" as const, title: "", image: "", text: "", link: "", code: NATIVE_BANNER_CODE },
  "in-article": { mode: "network" as const, title: "", image: "", text: "", link: "", code: NATIVE_BANNER_CODE },
};
