<details>
  <summary>Crédits</summary>
  <dl>
    <dt>Concept</dt>
    <dd>
      <a href="https://planispherecarre.org/" target="_blank" rel="noopener">Le planisphère carré</a>, du collectif
      Nuées, qui édite les affiches. Cette version interactive est une réalisation indépendante, non affiliée.
    </dd>
    <dt>Projection</dt>
    <dd>
      <a href="https://fr.wikipedia.org/wiki/Projection_quinconciale_de_Peirce" target="_blank" rel="noopener"
        >Quinconciale de Peirce</a
      >, Charles Sanders Peirce, 1879.
    </dd>
    <dt>Données</dt>
    <dd>
      Relief et contours :
      <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a>, domaine public.
    </dd>
    <dt>Code</dt>
    <dd>
      <a href="https://github.com/ThibautBaissac/peirce-projection" target="_blank" rel="noopener">Source sur GitHub</a
      >.
    </dd>
  </dl>
</details>

<style>
  details {
    position: fixed;
    right: 10px;
    bottom: 10px;
    max-width: min(320px, calc(100vw - 20px));
    border-radius: 7px;
    background: rgba(8, 20, 45, 0.82);
    font-size: 13px;
  }
  details[open] {
    background: rgba(8, 20, 45, 0.94);
  }
  summary {
    padding: 5px 9px;
    border-radius: 7px;
    cursor: pointer;
    list-style: none;
    text-align: right;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary:focus-visible {
    outline: 2px solid #ff3d7f;
    outline-offset: 2px;
  }
  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 6px 10px;
    margin: 0;
    padding: 4px 12px 12px;
  }
  dt {
    color: #a9b7cf;
  }
  dd {
    margin: 0;
  }
  a {
    color: #fff;
  }
  a:focus-visible {
    outline: 2px solid #ff3d7f;
    outline-offset: 2px;
  }
</style>
