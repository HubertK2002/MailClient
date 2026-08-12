import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Client, Provider, cacheExchange, fetchExchange } from 'urql'
import App from './App.tsx'
import './index.css'

const apiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

const client = new Client({
  url: `${apiUrl}/graphql`,
  exchanges: [cacheExchange, fetchExchange],
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider value={client}>
      <App />
    </Provider>
  </StrictMode>,
)
