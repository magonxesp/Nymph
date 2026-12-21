# Stickers de Telegram

[El catálogo local](../context/stickers.json) contiene las descripciones revisadas de Bocchi, Mambo, Anya y Blue Archive. De ForgerFamily solo se incluyen imágenes de Anya sola. La revisión de animaciones y vídeos se basa en sus miniaturas.

Nymph elige una categoría con `search_stickers` y recibe los identificadores, las descripciones y las intenciones comunicativas de esa categoría. La consulta se ejecuta en memoria. La conversación sigue consumiendo tokens del modelo de chat, incluida la lectura de las opciones y la respuesta tras usar la herramienta. Los stickers no requieren clasificación por API, embeddings ni PostgreSQL.

Al enviar un sticker por primera vez, el adaptador consulta el pack en Telegram y guarda en memoria los identificadores de envío para ese bot. Solo se pueden enviar stickers que figuren en el catálogo.

Para añadir un sticker, usa el campo `file_unique_id` de Telegram como `id`, elige una categoría y escribe dos campos breves en inglés. En `description` describe lo que se ve. En `intent` indica qué quiere comunicar Nymph al enviarlo. El campo `name` del pack es el nombre que aparece al final del enlace de Telegram. Reinicia el bot después de editar el catálogo. En Docker reconstruye la imagen para incluir los cambios.
