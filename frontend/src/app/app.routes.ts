import { Routes } from '@angular/router';
import { Home } from './components/home/home';
import { Pesquisa } from './components/pesquisa/pesquisa';
import { ReceitaDetalhe } from './components/receita-detalhe/receita-detalhe';
import { NovaReceita } from './components/nova-receita/nova-receita';

export const routes: Routes = [
  { path: '', component: Home },
  { path: 'pesquisa', component: Pesquisa },
  { path: 'receita/:id', component: ReceitaDetalhe },
  { path: 'nova-receita', component: NovaReceita },
  { path: '**', redirectTo: '' } // qualquer endereço desconhecido volta para o início
];
