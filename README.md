# DBD Collection Tracker

Projeto independente e comunitário para acompanhar sua coleção de **Dead by Daylight**: personagens, perks, prestígio, DLCs (com histórico de menor preço), calculadora de Auric Cells / Iridescent Shards, planejador de Bloodpoints e simulador de compras.

## Publicar no GitHub Pages
1. Crie um repositório no GitHub.
2. Envie **todos** os arquivos e pastas deste pacote (incluindo `.github/` e `scripts/`) para a raiz do repositório.
3. Em **Settings → Pages**, escolha **Deploy from a branch**, selecione `main` e a pasta `/ (root)`.

## Automações incluídas (GitHub Actions)
1. **Atualizar Preços Steam BR** (`.github/workflows/update-steam-prices.yml`): roda automaticamente todo dia às **15h15 (BRT)** consultando a API da Steam BR e atualizando `data.js` com preços, descontos e menor preço histórico.
2. **Verificar Novas DLCs** (`.github/workflows/check-new-dlcs.yml`): roda toda terça-feira às **16h00 (BRT)** e abre uma *Issue* no repositório se surgir alguma DLC nova de Dead by Daylight na Steam.

> **Importante:** Para que o commit automático de preços funcione, ative em **Settings → Actions → General → Workflow permissions** a opção **Read and write permissions** (e salve). Você também pode disparar qualquer um dos dois workflows manualmente na aba **Actions** do GitHub.
