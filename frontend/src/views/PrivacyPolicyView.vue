<script setup lang="ts">
import { PRIVACY_POLICY_VERSION } from '@/constants/privacyPolicy'

const providers = [
  {
    name: 'GitHub Pages',
    purpose: '提供前端網站的靜態託管與傳輸服務。',
    privacy:
      'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement',
  },
  {
    name: 'Render',
    purpose: '提供後端服務託管及網站請求處理。',
    privacy: 'https://render.com/privacy',
  },
  {
    name: 'MongoDB Atlas',
    purpose: '提供會員帳號、社群活動及服務相關資料的儲存與管理。',
    privacy: 'https://www.mongodb.com/legal/privacy/privacy-policy',
  },
  {
    name: 'Cloudinary',
    purpose: '在會員選擇上傳自訂頭像時，提供圖片處理、儲存及傳輸服務。',
    privacy: 'https://cloudinary.com/privacy',
  },
  {
    name: 'Google Gmail API',
    purpose: '提供帳號安全相關郵件的寄送服務。',
    privacy: 'https://policies.google.com/privacy',
  },
  {
    name: 'TMDB',
    purpose: '提供電影名稱、海報、類型及其他公開電影資訊。',
    privacy: 'https://www.themoviedb.org/privacy-policy',
  },
] as const
</script>

<template>
  <article class="page-shell py-12 sm:py-16 lg:py-20" aria-labelledby="privacy-heading">
    <div class="mx-auto max-w-[52rem]">
      <header class="border-b border-border pb-8">
        <p class="text-sm font-semibold tracking-[0.18em] text-accent-caramel uppercase">Movune</p>
        <h1
          id="privacy-heading"
          class="mt-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl"
        >
          隱私權政策
        </h1>
        <p class="mt-4 text-sm leading-6 text-muted-foreground">
          <span class="block">政策版本：{{ PRIVACY_POLICY_VERSION }}</span>
          <span class="block">生效日期：［正式發布日期］（目前尚未發布）</span>
        </p>
      </header>

      <div
        class="privacy-content mt-10 space-y-10 text-[15px] leading-8 text-muted-foreground sm:text-base"
      >
        <p>
          Movune
          重視你的個人資料與隱私權。本政策說明我們在提供電影探索、電影收藏及社群互動服務時，如何蒐集、處理、利用及保護你的個人資料，以及你可以行使的相關權利。
        </p>

        <section aria-labelledby="privacy-introduction">
          <h2 id="privacy-introduction">一、適用範圍</h2>
          <p>
            本隱私權政策適用於 Movune
            所提供的網站、會員帳號、電影探索、電影收藏、社群互動及帳號安全等相關服務。
          </p>
          <p>
            新會員註冊時，須閱讀並同意本政策。Movune
            將記錄同意時間及政策版本，作為當次同意的紀錄。此同意不涵蓋本政策未揭露的資料利用目的。
          </p>
          <p>
            若你選擇不提供建立帳號或使用服務所必要的資料，可能無法完成註冊、登入或使用部分會員功能。未提供選填資料，則可能影響與該資料相關的服務。
          </p>
        </section>

        <section aria-labelledby="privacy-data">
          <h2 id="privacy-data">二、我們蒐集的個人資料</h2>
          <p>依據你使用 Movune 的方式，我們可能蒐集及處理下列資料：</p>
          <h3>帳號與身分驗證資料</h3>
          <p>
            包括帳號、電子郵件、經雜湊處理的密碼、帳號權限、登入及工作階段驗證紀錄，以及隱私權政策的同意時間與版本。
          </p>
          <h3>個人資料與會員設定</h3>
          <p>包括暱稱、個人簡介、個人頭像，以及提供相關功能所需的設定與管理資訊。</p>
          <h3>電影品味與社群活動</h3>
          <p>
            包括電影收藏、收藏清單、Movie DNA 電影品味分析結果、追蹤與封鎖關係、通知及相關互動紀錄。
          </p>
          <h3>會員通訊與內容</h3>
          <p>
            包括你透過 Movune 傳送的私人訊息、參與的電影討論，以及與相關對話或討論空間有關的資料。
          </p>
          <h3>帳號安全與社群管理紀錄</h3>
          <p>包括檢舉內容、處理檢舉所需的相關證據、違規紀錄、帳號處置、案件審查及稽核紀錄。</p>
          <h3>帳號復原與驗證資料</h3>
          <p>包括密碼重設、電子郵件變更及相關身分驗證所需的資料。</p>
          <h3>服務運作紀錄</h3>
          <p>
            為維護服務穩定性及安全性，系統可能記錄必要的技術及服務請求資訊，用於問題排查、系統維護及安全管理。
          </p>
        </section>

        <section aria-labelledby="privacy-purposes">
          <h2 id="privacy-purposes">三、個人資料的利用目的與方式</h2>
          <p>
            Movune
            在提供及維護服務所必要的範圍內，透過電子化及資訊系統處理你的個人資料，主要用途包括：
          </p>
          <ul>
            <li>建立及管理會員帳號。</li>
            <li>提供登入、身分驗證及帳號安全功能。</li>
            <li>管理個人資料、電影收藏及會員設定。</li>
            <li>提供 Movie DNA 電影品味分析、電影推薦及同好探索。</li>
            <li>提供會員追蹤、私人訊息、電影討論及通知功能。</li>
            <li>寄送密碼重設及電子郵件變更驗證等帳號安全通知。</li>
            <li>處理檢舉、違規行為及會員爭議。</li>
            <li>維護服務安全、穩定性及正常運作。</li>
            <li>處理個人資料權利請求及履行適用法令所規定的義務。</li>
          </ul>
          <p>
            Movune
            不會任意將個人資料用於與上述目的無合理關聯的用途。若有超出原蒐集目的之利用需求，將依適用法令辦理。
          </p>
        </section>

        <section aria-labelledby="privacy-public">
          <h2 id="privacy-public">四、公開資料與會員互動</h2>
          <p>
            為提供電影社群及同好探索功能，你的暱稱、個人頭像、個人簡介及公開電影空間，可能依服務功能、會員設定及可見性規則顯示給具有存取權限的其他會員。
          </p>
          <p>私人訊息、檢舉內容及違規處理紀錄不會作為一般公開個人資料。</p>
          <p>
            私人訊息可由相關對話參與者存取。處理檢舉、維護服務安全或履行適用法令義務時，具權限的人員可能在必要範圍內處理相關資料。
          </p>
          <p>Movune 目前未提供私人訊息的端對端加密功能。</p>
          <p>
            請在分享個人簡介、頭像、討論內容或其他會員可見資訊前，審慎考量你希望公開的個人資料範圍。
          </p>
        </section>

        <section aria-labelledby="privacy-email">
          <h2 id="privacy-email">五、帳號安全與 Google Gmail API</h2>
          <p>
            Movune 使用專用電子郵件信箱 <span class="break-all">movune.app@gmail.com</span>，透過
            Google Gmail API 寄送密碼重設、電子郵件變更驗證等帳號安全相關郵件。
          </p>
          <p>為完成郵件寄送，必要的收件地址及郵件內容將由 Google 進行處理。</p>
          <p>
            Gmail API 的存取權限僅由 Movune 專用寄件信箱授予，且限於寄送郵件所需的
            <code>gmail.send</code> 權限。
          </p>
          <p>
            一般 Movune 會員不需要授權自己的 Google 帳號。Movune 不要求存取會員的 Gmail
            收件匣、郵件內容或聯絡人，也不提供 Google 帳號登入功能。
          </p>
          <p>
            Movune 對透過 Google API 取得之資料的使用及傳輸，將遵守
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noreferrer"
              >Google API Services User Data Policy</a
            >，包括其中的 Limited Use（有限使用）要求。
          </p>
          <p>使用 Google Gmail API 不代表 Google 對 Movune 提供背書、認證或核准。</p>
        </section>

        <section aria-labelledby="privacy-providers">
          <h2 id="privacy-providers">六、外部服務提供者及資料利用地區</h2>
          <p>為提供網站、資料儲存、圖片處理、電影資訊及郵件寄送等功能，Movune 使用下列外部服務：</p>
          <ul>
            <li v-for="provider in providers" :key="provider.name">
              <strong>{{ provider.name }}</strong
              >：{{ provider.purpose }}
              <a :href="provider.privacy" target="_blank" rel="noreferrer">查看其隱私資訊</a>
            </li>
          </ul>
          <p>
            外部服務提供者依其服務功能，在提供及維護相關服務所必要的範圍內處理資料。會員亦可參閱各服務提供者的隱私權政策，以了解其資料處理方式。
          </p>
          <p>
            由於 Movune
            使用雲端託管、資料儲存及其他外部服務，相關個人資料可能於台灣境內或境外進行儲存、處理及傳輸，實際利用地區依服務部署位置及各服務提供者的資料處理安排而定。
          </p>
          <p>
            除提供服務所必要的處理、依法應予提供或其他依法得利用的情形外，Movune
            不會任意向無關第三方揭露你的個人資料。
          </p>
        </section>

        <section aria-labelledby="privacy-browser">
          <h2 id="privacy-browser">七、Cookie 與登入驗證</h2>
          <p>
            Movune 使用登入驗證 Cookie
            及相關身分驗證憑證，以維持會員登入狀態、辨識已登入的會員及保護帳號安全。
          </p>
          <p>當你選擇「記住我」時，登入驗證 Cookie 的保存期間將相應延長。</p>
          <p>
            你可以透過瀏覽器設定管理或清除 Cookie。但若停用或清除提供登入功能所必要的
            Cookie，部分會員功能可能無法正常使用。
          </p>
        </section>

        <section aria-labelledby="privacy-retention">
          <h2 id="privacy-retention">八、資料保存與安全</h2>
          <p>
            Movune 在提供服務、維護帳號安全、處理爭議及履行適用法令義務所必要的期間保存個人資料。
          </p>
          <p>
            當原蒐集目的消失或保存期間屆滿時，將依適用法令處理相關資料；依法應保存或具有其他合法保存依據者，不在此限。
          </p>
          <p>
            Movune
            採取必要的技術及管理措施保護個人資料，包括密碼雜湊儲存、驗證憑證的使用期限及安全驗證機制、存取權限控制與服務憑證管理。
          </p>
          <p>
            然而，任何網路服務均無法保證絕對安全。建議你妥善保管帳號及密碼，並避免與他人共用登入資訊。
          </p>
          <p>登出或關閉瀏覽器並不代表儲存於伺服器的個人資料將立即刪除。</p>
          <p>
            目前 Movune
            尚未提供自助帳號刪除或完整個人資料匯出功能。如有相關需求，你可以依本政策所列的聯絡方式提出申請。
          </p>
        </section>

        <section aria-labelledby="privacy-rights">
          <h2 id="privacy-rights">九、你的個人資料權利與聯絡方式</h2>
          <p>依適用法令，你可以就自己的個人資料行使下列權利：</p>
          <ul>
            <li>查詢或請求閱覽。</li>
            <li>請求製給複製本。</li>
            <li>請求補充或更正。</li>
            <li>請求停止蒐集、處理或利用。</li>
            <li>請求刪除。</li>
          </ul>
          <p>
            上述權利不因本政策而受到限制。個別請求的處理，仍須依適用法令、法定保存義務及相關合法例外辦理。
          </p>
          <p>
            如欲行使個人資料權利，請使用你的 Movune
            註冊電子郵件與我們聯繫。為保護你的帳號及個人資料，我們可能在處理請求前，以合理方式確認你的身分。
          </p>
          <h3>服務營運與聯絡資訊</h3>
          <p>Movune 為個人開發及營運的電影探索與社群互動平台。</p>
          <p>
            如對本隱私權政策、個人資料處理方式或個人資料權利行使有任何疑問，請透過官方電子郵件與
            Movune 聯繫。
          </p>
          <p>
            官方聯絡信箱：<a class="break-all" href="mailto:movune.app@gmail.com"
              >movune.app@gmail.com</a
            >
          </p>
        </section>

        <section aria-labelledby="privacy-updates">
          <h2 id="privacy-updates">十、政策更新</h2>
          <p>Movune 可能因服務功能、資料處理方式或適用法令的變更而更新本隱私權政策。</p>
          <p>
            更新後的政策將公布於本頁，並標示相應的政策版本及生效日期。若涉及個人資料利用目的或
            Google API 資料存取及使用方式的重大變更，Movune
            將依適用法令及相關服務政策提供必要的告知，並於適用時重新取得同意。
          </p>
          <p>建議你定期查閱本頁，以了解最新的個人資料處理方式。</p>
        </section>
      </div>
    </div>
  </article>
</template>

<style scoped>
.privacy-content h2 {
  margin-bottom: 0.75rem;
  color: var(--foreground);
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.5;
}
.privacy-content h3 {
  margin-top: 1rem;
  color: var(--foreground);
  font-weight: 600;
}
.privacy-content p + p {
  margin-top: 0.75rem;
}
.privacy-content ul {
  margin-top: 0.75rem;
  list-style: disc;
  padding-left: 1.5rem;
}
.privacy-content li + li {
  margin-top: 0.5rem;
}
.privacy-content strong {
  color: var(--foreground);
  font-weight: 600;
}
.privacy-content a {
  color: var(--accent-caramel);
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 3px;
}
.privacy-content a:hover {
  color: var(--foreground);
}
.privacy-content a:focus-visible {
  border-radius: 0.125rem;
  outline: 2px solid var(--focus-ring);
  outline-offset: 3px;
}
.privacy-content code {
  overflow-wrap: anywhere;
  color: var(--foreground);
  font-size: 0.9em;
}
</style>
