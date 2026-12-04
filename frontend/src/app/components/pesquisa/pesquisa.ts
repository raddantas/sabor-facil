import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ReceitaService } from '../../services/receita.service';
import { Receita } from '../../models/receita';
import { ReceitaCard } from '../receita-card/receita-card';

@Component({
  selector: 'app-pesquisa',
  imports: [ReactiveFormsModule, ReceitaCard],
  templateUrl: './pesquisa.html'
})
export class Pesquisa {
  private fb = inject(FormBuilder);
  private receitaService = inject(ReceitaService);

  // formulário de pesquisa com validação: obrigatório, de 2 a 50 caracteres
  form = this.fb.nonNullable.group({
    nome: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]]
  });

  resultados = signal<Receita[]>([]);
  pesquisou = signal(false);
  carregando = signal(false);
  erro = signal('');

  pesquisar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.carregando.set(true);
    this.erro.set('');

    this.receitaService.pesquisarPorNome(this.form.controls.nome.value.trim()).subscribe({
      next: (dados) => {
        this.resultados.set(dados);
        this.pesquisou.set(true);
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set('Não foi possível pesquisar. Verifique se a API está rodando.');
        this.carregando.set(false);
      }
    });
  }
}
