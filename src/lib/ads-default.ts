export const BANNER_300X250_CODE = `<script>
  atOptions = {
    'key' : '2fb9156c97cd2b413c073a368a61bfda',
    'format' : 'iframe',
    'height' : 250,
    'width' : 300,
    'params' : {}
  };
</script>
<script data-cfasync="false" src="https://bauval.org/22/2fb9156c97cd2b413c073a368a61bfda"></script>`;

export const DEFAULT_ADS = {
  sidebar: { mode: "network" as const, title: "", image: "", text: "", link: "", code: BANNER_300X250_CODE },
  "in-article": { mode: "network" as const, title: "", image: "", text: "", link: "", code: BANNER_300X250_CODE },
};
