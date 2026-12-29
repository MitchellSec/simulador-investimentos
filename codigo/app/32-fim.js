// Liga tudo

const hot = window.claude?.hot;
hot?.snapshot?.(() => S);
if (hot?.ready) hot.ready(start);
else start(hot?.data);
