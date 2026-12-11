# DEV com o mesmo acesso do Secretário

O cargo `DEV` passa a acessar tudo o que o `SECRETARIO` acessa. Antes ele já tinha acesso total, menos em
três pontos reservados a cargos mais altos — agora incluídos:

- **Excluir usuários** (`DELETE /users/:id`): o `DEV` pode excluir usuários. Como cria qualquer cargo,
  também exclui qualquer cargo, inclusive outro `DEV`. Continua sem poder excluir a si mesmo e sem poder
  excluir o último gestor do município.
- **Auditoria do município** (`GET /activity-logs`): liberada para o `DEV`.
- **Notificações de suporte**: o `DEV` passa a receber `support` no `GET /notifications` (antes vinha
  `null`).
