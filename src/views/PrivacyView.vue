<script setup lang="ts">
import LegalPage from '@/components/legal/LegalPage.vue'
import { useSiteInfo } from '@/composables/useSiteInfo'

const site = useSiteInfo()
</script>

<template>
  <LegalPage title="Privacy Policy">
    <template v-if="site">
      <h2>Who is responsible</h2>
      <p>
        {{ site.operatorName }}, {{ site.operatorAddress }} is responsible for your data on this
        site. Contact: <a :href="`mailto:${site.contactEmail}`">{{ site.contactEmail }}</a
        >.
      </p>

      <h2>What is collected</h2>
      <ul>
        <li>
          <strong>No accounts:</strong> there is no sign-in, so no username, password or email
          address is collected from visitors.
        </li>
        <li>
          <strong>Games:</strong> uploaded games and their computer analysis are published on this
          site. A game contains the names and ratings of <em>both</em> players, the date, the moves
          and a link to the original game, if any. The site doesn't record who uploaded a game.
        </li>
        <li>
          <strong>Playing on Lichess (optional):</strong> if you connect your Lichess account on the
          "Play on Lichess" page, Lichess gives your browser an access token. It is kept in your
          browser's local storage and sent only to Lichess, never to this site's server.
          Disconnecting revokes it on Lichess and removes it from your browser. Your games are
          imported here only if you choose to import them after playing.
        </li>
        <li>
          <strong>Games against Argus:</strong> when a game on the "Play Argus" page ends, the
          site counts its result for the engine's public statistics: the Argus version, who won
          and how, your color, the number of moves, the thinking time and the day. Nothing in it
          identifies you, and the moves themselves are not kept.
        </li>
        <li>
          <strong>Technical data:</strong> your IP address is used briefly, in memory, to limit
          abuse. The application doesn't write it to its logs. The web server in front of the site
          may keep ordinary access logs for security for up to 14 days.
        </li>
      </ul>

      <h2>Cookies</h2>
      <p>
        This site doesn't set any cookies. There are no advertising or analytics cookies, so no
        consent banner is needed. The import page remembers the last Lichess and Chess.com username
        you imported from in your browser's local storage, so you don't have to type it again; it is
        never sent anywhere until you import, and clearing your browser data removes it. If you
        ask it to, it also remembers there that you accepted the Terms of Service, so you don't
        have to tick the box each time; "Forget" on the import page removes that.
      </p>

      <h2>Why your data is used (legal basis)</h2>
      <ul>
        <li>To publish the games you upload: performance of our agreement with you.</li>
        <li>
          To keep a public archive of chess games, including the names of opponents as they appear
          in the game record, and to protect the site from abuse: legitimate interests.
        </li>
      </ul>

      <h2>Who receives it</h2>
      <p>
        Games are public, so anyone can see them. The site is self-hosted in
        {{ site.hostingCountry }} without outside hosting or analytics providers. Your data is not
        sold. When you import a player's games, this server asks Lichess or Chess.com for that
        player's public games; your IP address isn't sent to them. Fonts and the chess engine are
        served by this site itself, and engine analysis runs in your browser.
      </p>

      <h2>How long it is kept</h2>
      <ul>
        <li>
          Games and analyses: <strong>permanently</strong>. Users can't delete a game once it's
          uploaded.
        </li>
      </ul>

      <h2>Your rights</h2>
      <p>
        Depending on the law that applies to you (such as the EU GDPR or the Swiss FADP), you can
        ask for access to your data, correction, erasure, restriction, portability, and you can
        object to its use. Email
        <a :href="`mailto:${site.contactEmail}`">{{ site.contactEmail }}</a> and you'll receive a
        reply within one month.
      </p>
      <p>
        <strong>This applies even though games are permanent.</strong> If you are a player in a game
        and make a valid erasure request, including if you never used this site, your name and links
        identifying you are removed from those games. The anonymous moves stay.
      </p>
      <p>You also have the right to complain to your data protection authority.</p>
    </template>
  </LegalPage>
</template>
