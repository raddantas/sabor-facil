import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ReceitaService } from '../../services/receita.service';
import { Receita, nomeCategoria } from '../../models/receita';

@Component({
  selector: 'app-receita-detalhe',
  imports: [RouterLink],
  templateUrl: './receita-detalhe.html'
})
export class ReceitaDetalhe implements OnInit {
  private route = inject(ActivatedRoute);
  private receitaService = inject(ReceitaService);

  receita = signal<Receita | null>(null);
  carregando = signal(true);
  erro = signal('');
  nomeCategoria = nomeCategoria;

  ngOnInit(): void {
    // pega o id que veio na URL: /receita/:id
    const id = Number(this.route.snapshot.paramMap.get('id'));

    this.receitaService.buscarPorId(id).subscribe({
      next: (dados) => {
        this.receita.set(dados);
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set('Receita não encontrada.');
        this.carregando.set(false);
      }
    });
  }
}
