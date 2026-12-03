/* =========================================================
   NPC FILMES — script.js (arquivo de script único do site)

   O que este arquivo faz:
   1. Busca filmes na API do TMDB usando os filtros da página
   2. Desenha os cards, pagina com "Carregar mais" e abre a sinopse
   3. Anima a interface: menu hambúrguer, hero dinâmico, frases e seções
   ========================================================= */

/* ---------- 1. CONFIGURAÇÃO DA API DO TMDB ---------- */
const apiKey = '46c9b61d5dbf35a4c4743e789c224e88';
const baseUrl = 'https://api.themoviedb.org/3';
const imgPoster = 'https://image.tmdb.org/t/p/w500';    // tamanho dos pôsteres
const imgBackdrop = 'https://image.tmdb.org/t/p/w1280'; // tamanho das imagens de fundo

/* ---------- 2. ESTADO DA PÁGINA ---------- */
// Guarda o que está sendo exibido para o resto do script usar
const estado = { termo: '', pagina: 1 };
let tempoDeBusca; // usado no atraso da busca (debounce)

/* ---------- 3. REFERÊNCIAS DOS ELEMENTOS DA PÁGINA ---------- */
const searchInput = document.getElementById('search');
const filtroGenero = document.getElementById('filtro-genero');
const filtroAno = document.getElementById('filtro-ano');
const filtroNota = document.getElementById('filtro-nota');
const filtroOrdenacao = document.getElementById('filtro-ordenacao');
const btnLimpar = document.getElementById('limpar-filtros');
const dicaFiltros = document.getElementById('dica-filtros');
const statusEl = document.getElementById('status');
const movieList = document.getElementById('movie-list');
const listaVazia = document.getElementById('lista-vazia');
const btnMais = document.getElementById('btn-mais');
const movieDetails = document.getElementById('movie-details');
const moviePoster = document.getElementById('movie-poster');
const movieTitle = document.getElementById('movie-title');
const movieYear = document.getElementById('movie-year');
const movieRuntime = document.getElementById('movie-runtime');
const movieRating = document.getElementById('movie-rating');
const movieVotes = document.getElementById('movie-votes');
const movieGenres = document.getElementById('movie-genres');
const movieOverview = document.getElementById('movie-overview');
const backBtn = document.getElementById('back-btn');
const menuBtn = document.getElementById('menu-btn');
const navLinks = document.getElementById('nav-links');
const heroImagens = document.getElementById('hero-imagens');
const heroDestaque = document.getElementById('hero-destaque');

/* ---------- 4. MONTAGEM DA URL CONFORME OS FILTROS ----------
   A página tem dois modos:
   • busca por título → endpoint /search/movie (aceita também o ano)
   • exploração       → endpoint /discover/movie (aceita TODOS os filtros) */
function montarUrl(pagina) {
  const comuns = { api_key: apiKey, language: 'pt-BR', page: pagina };
  const ano = filtroAno.value;

  // MODO 1 — busca por título
  if (estado.termo) {
    const params = new URLSearchParams({ ...comuns, query: estado.termo });
    if (ano) params.set('primary_release_year', ano);
    return `${baseUrl}/search/movie?${params}`;
  }

  // MODO 2 — exploração com filtros
  const params = new URLSearchParams({ ...comuns, include_adult: 'false' });

  if (filtroGenero.value) params.set('with_genres', filtroGenero.value);
  if (ano) params.set('primary_release_year', ano);
  if (filtroNota.value) {
    params.set('vote_average.gte', filtroNota.value);
    params.set('vote_count.gte', '100'); // evita filmes com poucos votos e nota inflada
  }

  // Ordenação escolhida pelo usuário (todas funcionam junto com os filtros)
  switch (filtroOrdenacao.value) {
    case 'nota':
      params.set('sort_by', 'vote_average.desc');
      params.set('vote_count.gte', '200');
      break;
    case 'recentes':
      params.set('sort_by', 'primary_release_date.desc');
      break;
    case 'cartaz':
      params.set('sort_by', 'primary_release_date.desc');
      params.set('with_release_type', '2,3'); // estreias de cinema
      break;
    case 'breve':
      params.set('sort_by', 'primary_release_date.asc');
      params.set('primary_release_date.gte', new Date().toISOString().slice(0, 10)); // de hoje em diante
      break;
    default: // 'populares'
      params.set('sort_by', 'popularity.desc');
  }

  return `${baseUrl}/discover/movie?${params}`;
}

/* ---------- 5. HTML DE UM CARD DA GRADE ---------- */
function cardHtml(filme) {
  const poster = filme.poster_path ? imgPoster + filme.poster_path : './img/logo.png';
  const ano = filme.release_date ? filme.release_date.slice(0, 4) : '—';
  const nota = filme.vote_average ? filme.vote_average.toFixed(1) : '—';

  return `
    <article class="filme-item" onclick="mostrarDetalhes(${filme.id})">
      <div class="filme-poster">
        <img src="${poster}" alt="Poster de ${filme.title}" loading="lazy">
        <div class="filme-hover">
          <box-icon name="play" color="#fff" size="46px"></box-icon>
          <span>Ver sinopse</span>
        </div>
      </div>
      <div class="filme-item-info">
        <h3>${filme.title}</h3>
        <div class="filme-meta">
          <span>${ano}</span>
          <span class="nota">★ ${nota}</span>
        </div>
      </div>
    </article>`;
}

/* ---------- 6. BUSCA DE FILMES NA API ---------- */
async function buscarFilmes(adicionar = false) {
  if (!adicionar) {
    estado.pagina = 1;
    movieList.innerHTML = '';
    btnMais.hidden = true;
  }
  statusEl.hidden = false;

  try {
    const pagina = adicionar ? estado.pagina + 1 : 1;
    const resposta = await fetch(montarUrl(pagina));
    const data = await resposta.json();
    const filmes = data.results || [];

    statusEl.hidden = true;
    estado.pagina = data.page || 1;

    // Na primeira carga substitui a grade; em "carregar mais" anexa ao final
    if (adicionar) {
      movieList.insertAdjacentHTML('beforeend', filmes.map(cardHtml).join(''));
    } else {
      movieList.innerHTML = filmes.map(cardHtml).join('');
    }

    // Aviso de "nenhum resultado"
    listaVazia.hidden = filmes.length > 0;
    if (!filmes.length) {
      listaVazia.textContent = estado.termo
        ? 'Nenhum filme encontrado para essa busca.'
        : 'Nenhum filme encontrado com esses filtros. Tente outras opções.';
    }

    // Botão "carregar mais" só aparece se houver próxima página
    // (a TMDB limita qualquer consulta a 500 páginas)
    const ultimaPagina = Math.min(data.total_pages || 1, 500);
    btnMais.hidden = !(data.page < ultimaPagina);
  } catch (erro) {
    statusEl.hidden = true;
    if (!movieList.children.length) {
      listaVazia.hidden = false;
      listaVazia.textContent = 'Erro ao carregar os filmes. Verifique sua conexão.';
    }
    console.error('Erro ao buscar filmes:', erro);
  }
}

/* ---------- 7. FILTROS (gênero, ano, nota, ordenação) ---------- */

// Preenche o select de gêneros com os dados da própria API
async function carregarGeneros() {
  try {
    const resposta = await fetch(`${baseUrl}/genre/movie/list?api_key=${apiKey}&language=pt-BR`);
    const data = await resposta.json();
    const generos = (data.genres || []).slice().sort((a, b) => a.name.localeCompare(b.name));

    filtroGenero.innerHTML =
      '<option value="">Todos os gêneros</option>' +
      generos.map(g => `<option value="${g.id}">${g.name}</option>`).join('');
  } catch (erro) {
    console.error('Erro ao carregar gêneros:', erro);
  }
}

// Preenche o select de anos (do ano atual até 1930)
function carregarAnos() {
  const anoAtual = new Date().getFullYear();
  let opcoes = '<option value="">Qualquer ano</option>';
  for (let ano = anoAtual; ano >= 1930; ano--) {
    opcoes += `<option value="${ano}">${ano}</option>`;
  }
  filtroAno.innerHTML = opcoes;
}

// Durante a busca por título, o TMDB não aceita gênero, nota nem ordenação:
// desativamos os selects e mostramos um aviso sincero ao usuário
function aplicarEstadoBusca() {
  const emBusca = !!estado.termo;
  [filtroGenero, filtroNota, filtroOrdenacao].forEach(selecao => {
    selecao.disabled = emBusca;
    selecao.closest('.campo').classList.toggle('desativado', emBusca);
  });
  dicaFiltros.hidden = !emBusca;
}

// Zera todos os filtros e recarrega a lista
function limparFiltros() {
  searchInput.value = '';
  estado.termo = '';
  filtroGenero.value = '';
  filtroAno.value = '';
  filtroNota.value = '';
  filtroOrdenacao.value = 'populares';
  aplicarEstadoBusca();
  buscarFilmes();
}

/* ---------- 8. MODAL DE SINOPSE ----------
   Abre a janela com a ficha completa do filme escolhido */

// Converte "152 minutos" em "2h 32min"
function formatarTempo(minutos) {
  if (!minutos) return 'Duração não informada';
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return horas ? `${horas}h ${String(resto).padStart(2, '0')}min` : `${resto}min`;
}

async function mostrarDetalhes(movieId) {
  // Abre a janela já com o aviso de carregamento
  movieDetails.hidden = false;
  document.body.style.overflow = 'hidden'; // trava a rolagem da página atrás do modal
  movieTitle.textContent = '';
  moviePoster.src = './img/logo.png';
  movieOverview.textContent = 'Carregando sinopse…';

  try {
    const resposta = await fetch(`${baseUrl}/movie/${movieId}?api_key=${apiKey}&language=pt-BR`);
    const filme = await resposta.json();

    // Preenche cada campo da ficha
    moviePoster.src = filme.poster_path ? imgPoster + filme.poster_path : './img/logo.png';
    moviePoster.alt = `Poster de ${filme.title}`;
    movieTitle.textContent = filme.title;
    movieYear.textContent = filme.release_date ? filme.release_date.slice(0, 4) : 'Sem data';
    movieRating.textContent = filme.vote_average ? `${filme.vote_average.toFixed(1)} / 10` : 'Sem nota';
    movieRuntime.textContent = formatarTempo(filme.runtime);
    movieVotes.textContent = `${(filme.vote_count || 0).toLocaleString('pt-BR')} votos`;
    movieGenres.textContent = (filme.genres || []).map(g => g.name).join(' • ') || 'Gênero não informado';
    movieOverview.textContent = filme.overview || 'Sinopse indisponível para este filme.';
  } catch (erro) {
    movieOverview.textContent = 'Erro ao carregar a sinopse. Tente novamente.';
    console.error('Erro ao buscar detalhes do filme:', erro);
  }
}

// Fecha a janela e devolve a rolagem à página
function fecharDetalhes() {
  movieDetails.hidden = true;
  document.body.style.overflow = '';
}

// Torna a função acessível pelo onclick dos cards gerados no HTML
window.mostrarDetalhes = mostrarDetalhes;

/* ---------- 9. HERO DINÂMO (backdrops da API) ----------
   Mostra as imagens de fundo dos filmes em destaque e
   troca de imagem a cada 7 segundos com um fade suave */
let destaques = [];
let indiceDestaque = 0;

async function carregarHero() {
  try {
    const resposta = await fetch(`${baseUrl}/movie/popular?api_key=${apiKey}&language=pt-BR&page=1`);
    const data = await resposta.json();
    destaques = (data.results || []).filter(filme => filme.backdrop_path).slice(0, 5);

    if (destaques.length) {
      mostrarBackdrop(destaques[0]);
      setInterval(rotacionarBackdrop, 7000);
    }
  } catch (erro) {
    console.error('Erro ao carregar destaque do hero:', erro); // o hero fica só com o gradiente
  }
}

function mostrarBackdrop(filme) {
  heroImagens.style.backgroundImage = `url("${imgBackdrop}${filme.backdrop_path}")`;
  heroImagens.classList.add('visivel');
  heroDestaque.hidden = false;
  heroDestaque.innerHTML = `<box-icon name="star" color="#cc00ff"></box-icon> Em destaque: ${filme.title}`;
  heroDestaque.dataset.id = filme.id;
}

function rotacionarBackdrop() {
  if (destaques.length < 2) return;
  heroImagens.classList.remove('visivel'); // fade de saída
  setTimeout(() => {
    indiceDestaque = (indiceDestaque + 1) % destaques.length;
    mostrarBackdrop(destaques[indiceDestaque]); // fade de entrada
  }, 900);
}

/* ---------- 10. MENU HAMBÚRGUER ANIMADO ----------
   O botão alterna as classes que fazem o X virar menu e
   os links caírem em cascata (ver css/style.css) */
function alternarMenu(abrir) {
  const estadoAberto = abrir !== undefined ? abrir : !navLinks.classList.contains('aberto');
  navLinks.classList.toggle('aberto', estadoAberto);
  menuBtn.classList.toggle('aberto', estadoAberto);
  menuBtn.setAttribute('aria-expanded', estadoAberto);
}

menuBtn.addEventListener('click', () => alternarMenu());

// Fecha o menu ao escolher um link
navLinks.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', () => alternarMenu(false));
});

/* ---------- 11. EVENTOS DA PÁGINA ---------- */

// Botões de filtro: qualquer mudança recarrega a lista do zero
[filtroGenero, filtroAno, filtroNota, filtroOrdenacao].forEach(campo => {
  campo.addEventListener('change', () => buscarFilmes());
});

// "Limpar" zera tudo
btnLimpar.addEventListener('click', limparFiltros);

// "Carregar mais" busca a próxima página e anexa na grade
btnMais.addEventListener('click', () => buscarFilmes(true));

// Busca por título com atraso de 400ms (evita chamada à API a cada letra)
searchInput.addEventListener('input', () => {
  clearTimeout(tempoDeBusca);
  tempoDeBusca = setTimeout(() => {
    estado.termo = searchInput.value.trim();
    aplicarEstadoBusca();
    buscarFilmes();
  }, 400);
});

// Fecha a sinopse: botão X, clique fora do modal ou tecla Esc
backBtn.addEventListener('click', fecharDetalhes);
movieDetails.addEventListener('click', evento => {
  if (evento.target === movieDetails) fecharDetalhes();
});
document.addEventListener('keydown', evento => {
  if (evento.key === 'Escape') {
    fecharDetalhes();
    alternarMenu(false);
  }
});

// O selo do hero abre a sinopse do filme em destaque
heroDestaque.addEventListener('click', () => mostrarDetalhes(Number(heroDestaque.dataset.id)));

/* ---------- 12. FRASE DE CINEMA NO RODAPÉ ----------
   Uma frase diferente aparece a cada 6 segundos */
const frases = [
  '"Antes do play, comece pela sinopse."',
  '"Todo grande clássico já foi um lançamento esperado por alguém."',
  '"Uma boa sinopse não conta o fim — ela faz você querer ver o filme."',
  '"Cada filme esconde uma história esperando por você."'
];
const fraseEl = document.getElementById('frase-cinema');
let indiceFrase = 0;

setInterval(() => {
  fraseEl.classList.add('trocando'); // fade out
  setTimeout(() => {
    indiceFrase = (indiceFrase + 1) % frases.length;
    fraseEl.textContent = frases[indiceFrase];
    fraseEl.classList.remove('trocando'); // fade in
  }, 400);
}, 6000);

/* ---------- 13. ANIMAÇÃO DE ENTRADA DAS SEÇÕES ----------
   As seções aparecem suavemente quando entram na tela */
if ('IntersectionObserver' in window) {
  const observador = new IntersectionObserver(entradas => {
    entradas.forEach(entrada => {
      if (entrada.isIntersecting) {
        entrada.target.classList.add('visivel');
        observador.unobserve(entrada.target); // anima uma única vez
      }
    });
  }, { threshold: 0.15 });

  document.querySelectorAll('.reveal').forEach(secao => observador.observe(secao));
} else {
  // Navegadores sem suporte apenas mostram as seções normalmente
  document.querySelectorAll('.reveal').forEach(secao => secao.classList.add('visivel'));
}

/* ---------- 14. INICIALIZAÇÃO ----------
   Monta os selects e carrega os filmes assim que a página abre */
carregarAnos();
carregarGeneros();
buscarFilmes();
carregarHero();
