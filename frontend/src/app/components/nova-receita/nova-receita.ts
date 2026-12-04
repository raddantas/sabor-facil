import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ReceitaService } from '../../services/receita.service';
import { CATEGORIAS, Categoria, Receita } from '../../models/receita';

// validador próprio: o campo de ingredientes é um texto com um ingrediente
// por linha, e precisa ter pelo menos uma linha preenchida
function ingredientesValidos(control: AbstractControl): ValidationErrors | null {
  const linhas = String(control.value ?? '')
    .split('\n')
    .map((linha) => linha.trim())
    .filter((linha) => linha !== '');
  return linhas.length > 0 ? null : { semIngredientes: true };
}

@Component({
  selector: 'app-nova-receita',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './nova-receita.html'
})
export class NovaReceita {
  private fb = inject(FormBuilder);
  private receitaService = inject(ReceitaService);

  categorias = CATEGORIAS;
  enviando = signal(false);
  sucesso = signal('');
  erro = signal('');

  // formulário reativo: cada campo com suas validações
  form = this.fb.nonNullable.group({
    nome: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(80)]],
    categoria: ['', [Validators.required]],
    autor: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
    tempoPreparo: [30, [Validators.required, Validators.min(1), Validators.max(1440), Validators.pattern(/^\d+$/)]],
    porcoes: [1, [Validators.required, Validators.min(1), Validators.max(100), Validators.pattern(/^\d+$/)]],
    ingredientes: ['', [Validators.required, ingredientesValidos]],
    modoPreparo: ['', [Validators.required, Validators.minLength(10)]]
  });

  // true quando o campo tem erro e o usuário já mexeu nele
  invalido(campo: keyof typeof this.form.controls): boolean {
    const controle = this.form.controls[campo];
    return controle.invalid && (controle.touched || controle.dirty);
  }

  enviar(): void {
    this.sucesso.set('');
    this.erro.set('');

    if (this.form.invalid) {
      this.form.markAllAsTouched(); // mostra os erros de todos os campos
      return;
    }

    const valores = this.form.getRawValue();

    // monta o objeto do modelo Receita com os dados do formulário
    const receita = new Receita();
    receita.nome = valores.nome.trim();
    receita.categoria = valores.categoria as Categoria;
    receita.autor = valores.autor.trim();
    receita.tempoPreparo = Number(valores.tempoPreparo);
    receita.porcoes = Number(valores.porcoes);
    receita.ingredientes = valores.ingredientes
      .split('\n')
      .map((linha) => linha.trim())
      .filter((linha) => linha !== '');
    receita.modoPreparo = valores.modoPreparo.trim();

    this.enviando.set(true);
    this.receitaService.cadastrar(receita).subscribe({
      next: () => {
        this.sucesso.set('Receita enviada! Ela vai aparecer no site depois de ser aprovada pela moderação.');
        this.form.reset();
        this.enviando.set(false);
      },
      error: (resposta) => {
        this.erro.set(resposta.error?.mensagem ?? 'Não foi possível enviar a receita. Verifique se a API está rodando.');
        this.enviando.set(false);
      }
    });
  }
}
